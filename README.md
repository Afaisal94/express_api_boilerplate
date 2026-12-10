# Express API Boilerplate

REST API boilerplate dengan Node.js + Express 5 + PostgreSQL + Redis. Struktur, kontrak HTTP, pesan response.

## Fitur

- Autentikasi JWT dengan refresh token **rotation** (SHA-256 hash di database, bukan token mentah).
- Verifikasi email berbasis OTP (6 digit, bcrypt, batas percobaan, kedaluwarsa).
- Lupa & reset password dengan OTP; selalu sukses (anti-enumeration).
- CRUD Post dan Category dengan relasi kategori.
- Health check PostgreSQL + Redis dalam satu anggaran 2 detik.
- Rate limit token bucket 5 rps / burst 10 khusus `/api/auth`.
- Header keamanan, validasi body 1 MB, logging terstruktur (pino).
- Dokumentasi OpenAPI 3.0.3 + Swagger UI.
- Docker & docker compose (app + PostgreSQL + Redis).

## Persyaratan

- Node.js **>= 22** (dikembangkan pada v24)
- PostgreSQL 16+ dan Redis 7+ (lokal atau lewat Docker)
- API key Brevo untuk pengiriman email OTP

## Instalasi

```bash
cp .env.example .env
# isi JWT_SECRET (minimal 32 karakter) dan BREVO_API_KEY
npm install
npm run migrate
npm run dev
```

Server berjalan di `http://localhost:3000`. Swagger UI tersedia di `/swagger`.

> **Penting:** `JWT_SECRET` wajib diisi dengan nilai acak minimal 32 karakter. Aplikasi menolak start (exit 1) bila secret kosong, masih nilai default, atau terlalu pendek. Pada `APP_ENV=production`, `DB_SSLMODE=disable` juga ditolak.

## Skrip

| Perintah | Fungsi |
| --- | --- |
| `npm start` | Jalankan server |
| `npm run dev` | Jalankan dengan auto-reload |
| `npm run migrate` | Buat tabel yang belum ada |
| `npm run swagger:build` | Tulis ulang `docs/swagger.json` dan `docs/swagger.yaml` |
| `npm test` | Unit + integration test (integration di-skip bila DB/Redis mati) |
| `npm run test:coverage` | Test beserta laporan cakupan |
| `npm run lint` | ESLint |

## Arsitektur

Alur dependensi satu arah; setiap lapisan hanya mengenal lapisan di bawahnya.

```mermaid
flowchart TD
    A[routes/index.js] --> B[controllers]
    B --> C[services]
    C --> D[repositories]
    D --> E[(PostgreSQL)]
    C --> F[mailer - Brevo HTTP]
    B --> G[dtos - zod schema]
    H[middlewares] --> A
    I[app.js - wiring] --> A
```

- **Controllers** hanya menangani HTTP (status, envelope, pesan) — tidak menyentuh database.
- **Services** memuat aturan bisnis — tidak mengenal Express maupun SQL.
- **Repositories** satu-satunya lapisan yang mengimpor `pg`.
- **Models** tidak mengimpor apa pun.
- Wiring repository → service → controller terpusat di `src/app.js` dan `src/server.js`.

## Endpoint

### Umum

| Method | Path | Keterangan |
| --- | --- | --- |
| GET | `/` | `{ "message": "Hello World!" }` — tanpa envelope |
| GET | `/health` | 200 sehat / 503 `degraded` |
| GET | `/swagger` | Swagger UI |
| GET | `/swagger/swagger.json` | Spesifikasi OpenAPI |

### Auth (`/api/auth`, kena rate limit)

| Method | Path | Keterangan |
| --- | --- | --- |
| POST | `/register` | 201, kirim OTP verifikasi |
| POST | `/verify-email` | Verifikasi OTP |
| POST | `/resend-otp` | Kirim ulang OTP |
| POST | `/login` | 200, access + refresh token |
| POST | `/refresh` | Rotasi refresh token |
| POST | `/logout` | Cabut refresh token (idempoten) |
| POST | `/forgot-password` | Selalu 200 |
| POST | `/reset-password` | Reset + cabut semua refresh token |

### Terproteksi (butuh `Authorization: Bearer <access_token>`)

| Method | Path | Keterangan |
| --- | --- | --- |
| GET/POST | `/api/posts` | Daftar / buat post |
| GET/PUT/DELETE | `/api/posts/:id` | Detail / ubah / hapus |
| GET/POST | `/api/categories` | Daftar / buat kategori |
| GET/PUT/DELETE | `/api/categories/:id` | Detail / ubah / hapus |

## Format Response

Berhasil:

```json
{ "success": true, "message": "Lists Data Posts", "data": [] }
```

Gagal:

```json
{ "success": false, "message": "Record not found!" }
```

Kesalahan validasi:

```json
{
  "success": false,
  "message": "Validation error",
  "errors": [{ "field": "Name", "message": "Should be at least 2 characters" }]
}
```

`field` memakai nama field struct acuan Go (mis. `ConfirmPassword`, `CategoryID`), bukan nama JSON.

## Keputusan Implementasi

Beberapa hal yang tidak sepenuhnya eksplisit di PRD dan perlu diketahui konsumen API:

1. **`:id` tidak valid diperlakukan sebagai 404.** ID yang bukan bilangan bulat positif (`abc`, `0`, `-1`, `1.5`) langsung dijawab `404` `{"success":false,"message":"Record not found!"}` tanpa menyentuh database. Ini memilih opsi "diperlakukan sebagai tidak ditemukan" dari PRD §13.5.
2. **`429` bukan bagian tabel status di PRD**, tetapi diwajibkan oleh §13.3; response-nya `{"success":false,"message":"Too many requests. Please slow down."}`.
3. **`Content-Type` tidak didukung → 400** `{"success":false,"message":"Invalid request body"}` untuk method ber-body pada path `/api/*`, sehingga tidak pernah menjadi 500.
4. **Body melebihi 1 MB → 400** `Request body too large` (bukan 413) agar tetap dalam bentuk envelope dan tidak memutus koneksi.
5. **`X-XSS-Protection: 1; mode=block`** dipasang manual. Helmet v8 selalu mengirim `0` dan tidak menyediakan opsi untuk mengubahnya, sedangkan PRD §13.2 mensyaratkan nilai lama tersebut; header lain dari helmet yang tidak diminta dimatikan agar respons persis sama dengan acuan.
6. **Swagger UI tanpa pengecualian CSP.** UI memakai aset dari paket `swagger-ui-dist` yang dilayani Express sendiri, sehingga CSP `default-src 'self'` tidak memblokirnya. Bila nanti aset diambil dari CDN, `Content-Security-Policy` perlu dikecualikan untuk `/swagger`.
7. **Nama kategori unik termasuk baris yang sudah dihapus.** Database memakai `UNIQUE` pada `categories.category`, jadi membuat ulang nama kategori yang pernah dihapus menghasilkan 500 — sama seperti acuan.

## Konfigurasi Environment

Semua variabel dibaca dari `.env`. Daftar lengkap ada di `.env.example`; yang utama:

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `APP_ENV` | `development` | `production` mengaktifkan log JSON dan mewajibkan SSL DB |
| `APP_PORT` | `3000` | Port HTTP (alias lama: `PORT`) |
| `DB_HOST` / `DB_PORT` | `127.0.0.1` / `5432` | PostgreSQL |
| `DB_USER` / `DB_PASSWORD` / `DB_NAME` | `postgres` / — / `db_go_api` | Kredensial DB |
| `DB_SSLMODE` | `disable` | Wajib `require`/`verify-full` di production |
| `DB_POOL_MAX` | `10` | Ukuran connection pool |
| `REDIS_HOST` / `REDIS_PORT` | `localhost` / `6379` | Redis |
| `JWT_SECRET` | `change-me-in-production` | **Wajib diganti**, minimal 32 karakter |
| `JWT_ACCESS_TTL_MINUTES` | `15` | Masa berlaku access token |
| `REFRESH_TOKEN_TTL_DAYS` | `30` | Masa berlaku refresh token |
| `OTP_EXPIRE_MINUTES` | `15` | Masa berlaku OTP |
| `OTP_MAX_ATTEMPTS` | `5` | Percobaan OTP sebelum diblokir |
| `BREVO_API_KEY` | — | Kunci API Brevo; wajib untuk kirim email |
| `SMTP_FROM` | `noreply@firstapp.local` | Pengirim yang sudah diverifikasi di Brevo |
| `RATE_LIMIT_RPS` / `RATE_LIMIT_BURST` | `5` / `10` | Token bucket `/api/auth` |
| `LOG_LEVEL` | `info` | `trace`…`fatal`; otomatis `debug` di development |
| `TIMEZONE` | `Asia/Jakarta` | Zona waktu proses |

`JWT_SECRET`, `BREVO_API_KEY`, dan password tidak pernah ditulis ke log; field sensitif (`authorization`, `cookie`, `password`, `confirm_password`, `refresh_token`, `otp`) diredaksi.

## Docker

```bash
docker compose up --build
```

Menjalankan app beserta PostgreSQL dan Redis. Port host dapat diubah lewat `APP_PORT_HOST`, `DB_PORT_HOST`, dan `REDIS_PORT_HOST`. Aplikasi menunggu health check PostgreSQL sebelum start, lalu menjalankan migrasi secara otomatis.

## Pengujian

```bash
npm test            # 114 unit test + integration test
npm run test:coverage
```

- **Unit test** mencakup `utils/token`, `utils/validator`, seluruh service, mailer, serta middleware (header keamanan, auth, rate limit, validasi, error handler) — semuanya dengan repository tiruan, tanpa database.
- **Integration test** (`tests/integration`) memakai PostgreSQL dan Redis nyata. Bila keduanya tidak tersedia, test tersebut **di-skip otomatis** dan tidak menggagalkan suite, sehingga `npm test` tetap hijau di mesin tanpa service.
- Cakupan saat ini: `src/services` 84,9% baris, `src/middlewares` 91,4%.

## Lisensi

MIT
