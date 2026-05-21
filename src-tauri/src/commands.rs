use crate::db::Database;
use serde::{Deserialize, Serialize};
use tauri::State;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Todo {
    pub id: String,
    pub title: String,
    pub deadline: Option<String>,
    pub completed: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[tauri::command]
pub fn get_todos(db: State<Database>) -> Result<Vec<Todo>, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT id, title, deadline, completed, created_at, updated_at
             FROM todos WHERE completed = 0
             ORDER BY
                CASE WHEN deadline IS NULL OR deadline = '' THEN 1 ELSE 0 END,
                deadline ASC,
                created_at ASC",
        )
        .map_err(|e| e.to_string())?;

    let todos = stmt
        .query_map([], |row| {
            Ok(Todo {
                id: row.get(0)?,
                title: row.get(1)?,
                deadline: row.get(2)?,
                completed: row.get::<_, i32>(3)? != 0,
                created_at: row.get(4)?,
                updated_at: row.get(5)?,
            })
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    Ok(todos)
}

#[tauri::command]
pub fn get_done_todos(db: State<Database>) -> Result<Vec<Todo>, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT id, title, deadline, completed, created_at, updated_at
             FROM todos WHERE completed = 1
             ORDER BY updated_at DESC LIMIT 50",
        )
        .map_err(|e| e.to_string())?;

    let todos = stmt
        .query_map([], |row| {
            Ok(Todo {
                id: row.get(0)?,
                title: row.get(1)?,
                deadline: row.get(2)?,
                completed: row.get::<_, i32>(3)? != 0,
                created_at: row.get(4)?,
                updated_at: row.get(5)?,
            })
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    Ok(todos)
}

#[tauri::command]
pub fn add_todo(db: State<Database>, title: String, deadline: Option<String>) -> Result<Todo, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let id = uuid_v4();
    let now = iso_now();

    conn.execute(
        "INSERT INTO todos (id, title, deadline, completed, created_at, updated_at) VALUES (?1, ?2, ?3, 0, ?4, ?5)",
        rusqlite::params![id, title, deadline, now, now],
    )
    .map_err(|e| e.to_string())?;

    Ok(Todo {
        id,
        title,
        deadline,
        completed: false,
        created_at: now.clone(),
        updated_at: now,
    })
}

#[tauri::command]
pub fn add_todos_batch(db: State<Database>, titles: Vec<String>) -> Result<Vec<Todo>, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let now = iso_now();
    let mut todos = Vec::new();

    for title in titles {
        if title.trim().is_empty() {
            continue;
        }
        let id = uuid_v4();
        conn.execute(
            "INSERT INTO todos (id, title, deadline, completed, created_at, updated_at) VALUES (?1, ?2, ?3, 0, ?4, ?5)",
            rusqlite::params![id, title.trim(), rusqlite::types::Null, now, now],
        )
        .map_err(|e| e.to_string())?;

        todos.push(Todo {
            id,
            title: title.trim().to_string(),
            deadline: None,
            completed: false,
            created_at: now.clone(),
            updated_at: now.clone(),
        });
    }

    Ok(todos)
}

#[tauri::command]
pub fn complete_todo(db: State<Database>, id: String) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let now = iso_now();

    conn.execute(
        "UPDATE todos SET completed = 1, updated_at = ?1 WHERE id = ?2",
        rusqlite::params![now, id],
    )
    .map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
pub fn delete_todo(db: State<Database>, id: String) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM todos WHERE id = ?1", rusqlite::params![id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn edit_todo(
    db: State<Database>,
    id: String,
    title: String,
    deadline: Option<String>,
) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let now = iso_now();

    conn.execute(
        "UPDATE todos SET title = ?1, deadline = ?2, updated_at = ?3 WHERE id = ?4",
        rusqlite::params![title, deadline, now, id],
    )
    .map_err(|e| e.to_string())?;

    Ok(())
}

fn uuid_v4() -> String {
    use std::time::{SystemTime, UNIX_EPOCH};
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_nanos();
    format!("n{}", nanos)
}

fn iso_now() -> String {
    use std::time::{SystemTime, UNIX_EPOCH};
    let dur = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default();
    let secs = dur.as_secs();
    let micros = dur.subsec_micros();
    // Simple ISO 8601 formatting
    let days = secs / 86400;
    let time_secs = secs % 86400;
    let hours = time_secs / 3600;
    let mins = (time_secs % 3600) / 60;
    let secs = time_secs % 60;

    // Calculate year/month/day from days since epoch
    let (year, month, day) = days_to_date(days);
    format!(
        "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}.{:06}Z",
        year, month, day, hours, mins, secs, micros
    )
}

fn days_to_date(days: u64) -> (u64, u64, u64) {
    let mut y = 1970i64;
    let mut d = days as i64;

    loop {
        let yr_days = if is_leap(y) { 366 } else { 365 };
        if d < yr_days {
            break;
        }
        d -= yr_days;
        y += 1;
    }

    let months_days = if is_leap(y) {
        [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    } else {
        [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    };

    let mut m = 0;
    for &md in &months_days {
        if d < md {
            break;
        }
        d -= md;
        m += 1;
    }

    (y as u64, (m + 1) as u64, (d + 1) as u64)
}

fn is_leap(year: i64) -> bool {
    (year % 4 == 0 && year % 100 != 0) || year % 400 == 0
}
