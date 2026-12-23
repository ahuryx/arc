//! Numbers for the System widget.

use std::{path::Path, sync::Mutex, time::Instant};

use serde_json::{json, Value};
use sysinfo::{Disks, MemoryRefreshKind, System};
use tauri::State;

/// Filled on first use, so it costs nothing while the widget is off.
#[derive(Default)]
pub struct Monitor(Mutex<Option<Sampler>>);

struct Sampler {
    system: System,
    /// Bytes received and sent since the computer started.
    traffic: (u64, u64),
    disks: Disks,
    sampled: Instant,
}

/// Total bytes in and out of real network cards. A VPN or a virtual switch
/// sends the same bytes through a card again, so those do not count.
#[cfg(windows)]
fn traffic() -> (u64, u64) {
    use windows_sys::Win32::NetworkManagement::IpHelper::{
        FreeMibTable, GetIfTable2, MIB_IF_TABLE2,
    };
    // First two bits of InterfaceAndOperStatusFlags.
    const HARDWARE: u8 = 1;
    const FILTER: u8 = 2;

    let mut table: *mut MIB_IF_TABLE2 = std::ptr::null_mut();
    // SAFETY: Windows fills `table` when it returns 0, with `NumEntries` rows
    // that stay valid until FreeMibTable.
    unsafe {
        if GetIfTable2(&mut table) != 0 {
            return (0, 0);
        }
        let rows =
            std::slice::from_raw_parts((*table).Table.as_ptr(), (*table).NumEntries as usize);
        let total = rows
            .iter()
            .filter(|row| {
                row.InterfaceAndOperStatusFlags._bitfield & (HARDWARE | FILTER) == HARDWARE
            })
            .fold((0, 0), |(down, up), row| {
                (down + row.InOctets, up + row.OutOctets)
            });
        FreeMibTable(table.cast());
        total
    }
}

#[cfg(not(windows))]
fn traffic() -> (u64, u64) {
    let is_card = |name: &str| {
        if cfg!(target_os = "macos") {
            name.starts_with("en")
        } else {
            Path::new("/sys/class/net")
                .join(name)
                .join("device")
                .exists()
        }
    };
    sysinfo::Networks::new_with_refreshed_list()
        .map(|networks| {
            networks
                .iter()
                .filter(|(name, _)| is_card(&name.to_string_lossy()))
                .fold((0, 0), |(down, up), (_, card)| {
                    (down + card.total_received(), up + card.total_transmitted())
                })
        })
        .unwrap_or_default()
}

impl Sampler {
    fn new() -> Result<Self, sysinfo::Error> {
        Ok(Self {
            system: System::new()?,
            traffic: traffic(),
            disks: Disks::new_with_refreshed_list()?,
            sampled: Instant::now(),
        })
    }
}

/// CPU and network values cover the time since the previous call.
#[tauri::command(async)]
pub fn system_stats(monitor: State<Monitor>) -> Result<Value, String> {
    let mut slot = monitor.0.lock().map_err(|e| e.to_string())?;
    if slot.is_none() {
        *slot = Some(Sampler::new().map_err(|e| e.to_string())?);
    }
    let Some(Sampler {
        system,
        traffic: last,
        disks,
        sampled,
    }) = slot.as_mut()
    else {
        return Err("no system data".into());
    };

    system.refresh_cpu_usage();
    system.refresh_memory_specifics(MemoryRefreshKind::nothing().with_ram());
    disks.refresh(true);
    let seconds = sampled.elapsed().as_secs_f64().max(0.001);
    *sampled = Instant::now();

    let now = traffic();
    // Lower when a card was unplugged.
    let down = now.0.saturating_sub(last.0);
    let up = now.1.saturating_sub(last.1);
    *last = now;

    // The system drive only: several mounts can share one physical disk.
    let root = Path::new(if cfg!(windows) { "C:\\" } else { "/" });
    let disk = disks
        .iter()
        .find(|disk| disk.mount_point() == root)
        .map(|disk| {
            json!({
                "used": disk.total_space() - disk.available_space(),
                "total": disk.total_space(),
            })
        });

    Ok(json!({
        "cpu": system.global_cpu_usage(),
        "memory": { "used": system.used_memory(), "total": system.total_memory() },
        "disk": disk,
        "down": down as f64 / seconds,
        "up": up as f64 / seconds,
        "uptime": System::uptime().map_err(|e| e.to_string())?,
    }))
}
