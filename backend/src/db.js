import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

const { Pool } = pg;

export const pool = new Pool({
  host: process.env.PGHOST || "localhost",
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE || "rentdesk_db",
  user: process.env.PGUSER || "rentdesk_user",
  password: process.env.PGPASSWORD || "rentdesk_password",
});

function formatNotice(rawMessage) {
  const match = rawMessage.match(/^\[([^\]]+)\]\s*(.*)$/);
  const triggerName = match ? match[1] : "POSTGRESQL NOTICE";
  const message = match ? match[2] : rawMessage;

  let severity = "info";
  if (/GECİKMİŞ|Uyarı kaydedildi/i.test(message)) {
    severity = "error";
  } else if (/sonlandırıldı|silindi/i.test(message)) {
    severity = "warning";
  } else if (/oluşturuldu|ÖDENDİ|DOLU/i.test(message)) {
    severity = "success";
  }

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    triggerName,
    severity,
    message,
    timestamp: new Date().toLocaleTimeString("tr-TR", { hour12: false }),
  };
}

export function makeActionNotice(triggerName, severity, message) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    triggerName,
    severity,
    message,
    timestamp: new Date().toLocaleTimeString("tr-TR", { hour12: false }),
  };
}

export async function query(text, params = []) {
  return pool.query(text, params);
}

export async function queryWithNotices(text, params = []) {
  const client = await pool.connect();
  const notices = [];

  const handleNotice = (msg) => {
    if (msg?.message) {
      notices.push(formatNotice(msg.message));
    }
  };

  client.on("notice", handleNotice);
  try {
    const result = await client.query(text, params);
    return { rows: result.rows, rowCount: result.rowCount, notices };
  } finally {
    client.removeListener("notice", handleNotice);
    client.release();
  }
}

export function mapPgError(err) {
  if (!err || !err.code) {
    return { status: 500, error: err?.message || "Beklenmeyen veritabanı hatası." };
  }

  switch (err.code) {
    case "23514": // CHECK constraint violation
      return {
        status: 400,
        error: `CHECK kısıtı ihlali (${err.constraint || "check"}): Girilen sayısal değer geçersiz.`,
      };
    case "23503": // FOREIGN KEY / ON DELETE RESTRICT violation
      return {
        status: 409,
        error: `Silme/İlişki kısıtı (ON DELETE RESTRICT — ${err.constraint || "fk"}): İlişkili kayıt bulunduğu için işlem engellendi.`,
      };
    case "23505": // UNIQUE violation
      return {
        status: 409,
        error: `Benzersizlik kısıtı ihlali (${err.constraint || "unique"}): Bu kayıt zaten mevcut veya dairenin aktif sözleşmesi var.`,
      };
    case "22P02": // Invalid input syntax
      return {
        status: 400,
        error: "Geçersiz veri formatı gönderildi.",
      };
    case "P0001": // PL/pgSQL RAISE EXCEPTION
      return {
        status: 400,
        error: err.message,
      };
    default:
      return {
        status: 500,
        error: err.message || "Veritabanı işlemi başarısız oldu.",
      };
  }
}
