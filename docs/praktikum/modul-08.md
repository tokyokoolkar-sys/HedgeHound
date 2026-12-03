# Dokumen Teknis Modul 8 — RESTful API dengan Route Handlers

Nama/NIM   : Ataqah Ramadhan Widiyana Putra / 105224022
Repositori : https://github.com/tokyokoolkar-sys/HedgeHound
Branch     : `praktikum/modul-08` (commit `3e32768`)

Catatan penyesuaian: modul memakai entitas `Item`/`Ulasan` dan rute `/katalog`. Produk ini memakai
pemetaan dari Modul 6 dan 7: `Item` → `PaperTicket`, `Ulasan` → `PaperOutcome` (relasi `ticketId`,
`onDelete: Restrict`), dan `/katalog` → `/api/v1/paper-tickets`.

**Status dokumen:** kode dan spesifikasi sudah diverifikasi. Pengujian manual terhadap database
**belum dijalankan** (lihat bagian 5). Bagian yang bergantung pada pengujian itu ditandai.

## 1. Daftar Endpoint

Semua path di bawah `/api/v1`. Kolom kebutuhan belum bisa diisi dengan ID: `docs/kebutuhan.md`
belum ada di repositori. Kolom ini perlu dilengkapi setelah berkas itu dibuat.

| No | Metode | Path | Kebutuhan (ID) | Kode status yang mungkin |
|---|---|---|---|---|
| 1 | GET | `/paper-tickets` | - | 200, 400 |
| 2 | POST | `/paper-tickets` | - | 201, 400, 422 |
| 3 | GET | `/paper-tickets/{id}` | - | 200, 400, 404 |
| 4 | PATCH | `/paper-tickets/{id}` | - | 200, 400, 404, 422 |
| 5 | DELETE | `/paper-tickets/{id}` | - | 204, 400, 404, 409 |
| 6 | GET | `/paper-tickets/{id}/outcome` | - | 200, 400, 404 |

Metode lain pada path yang sama (misalnya PUT) dijawab 405 oleh Next.js. OPTIONS dijawab 204 dengan
header `Allow`.

## 2. Implementasi Route Handler dan Validasi

**Struktur folder**

```
src/app/api/v1/paper-tickets/
├── route.ts                 GET (daftar), POST (buat)
├── [id]/route.ts            GET, PATCH, DELETE
└── [id]/outcome/route.ts    GET (hasil satu tiket)
src/lib/api/problem.ts       helper: problem(), galatValidasi(), bacaJson(), bacaId(),
                             idTidakSah(), tidakAda(), kodePrisma()
src/lib/schemas/paper-ticket.ts   skema Zod (lihat di bawah)
```

`problem.ts` adalah satu-satunya tempat bentuk galat dibuat. Setiap handler memakai helper itu, sehingga
format galat sama di semua endpoint.

**Skema Zod**

- *Body POST* (`skemaTiketBaru`): `symbol`, `side`, `notionalUsd`, `leverage`, `holdHours`, `note`, dan
  `confirmPaper` yang harus JSON `true`.
- *Body PATCH* (`skemaTiketUbah`): sama, tetapi semua field opsional dan minimal satu field harus dikirim.
- *Parameter path* (`skemaId`): string 1–64 karakter, hanya huruf, angka, `-`, dan `_`.
- *Parameter kueri* (`skemaKueriTiket`): `halaman` 1–100000 (default 1), `batas` 1–50 (default 10),
  `side` `long`/`short` (opsional). Angka hanya boleh digit desimal.

Aturan field yang sama dipakai form Modul 5 (`paperTicketSchema`) dan API. Form tetap berfungsi; satu
perubahan: karakter NUL di `note` sekarang ditolak di kedua jalur.

**Aturan pemetaan hasil ke kode status**

| Kode | Kapan dipakai | Contoh di API ini |
|---|---|---|
| 400 Bad Request | Permintaan rusak, sebelum isi diperiksa: body bukan JSON, id tidak sesuai format, parameter kueri tidak valid, atau parameter kueri berulang. | `GET /paper-tickets/%21`, `POST` dengan body `{"symbol":`, `?batas=500` |
| 404 Not Found | Format id benar, tetapi tiket tidak ada. Prisma `P2025` pada PATCH/DELETE juga dipetakan ke sini. | `GET /paper-tickets/cnonexistent0000000000` |
| 409 Conflict | Keadaan data menolak operasi. DELETE ditolak jika tiket masih punya hasil (`PaperOutcome`). Prisma `P2003` (relasi berubah antara hitung dan hapus) juga dipetakan ke 409. | `DELETE /paper-tickets/seed-ticket-btc` |
| 422 Unprocessable Content | JSON valid, tetapi isinya gagal aturan skema. Termasuk PATCH tanpa field. | `symbol: "ab"`, `confirmPaper: false`, `PATCH {}` |

Pembedaan 400 dan 422: 400 untuk "bentuk permintaan tidak bisa dibaca", 422 untuk "bentuknya benar, isinya
tidak diterima". Ini mengikuti Tabel 2 modul.

## 3. Format Galat Problem Details

Semua galat memakai `Content-Type: application/problem+json` dan bentuk RFC 9457. Contoh di bawah diambil
dari keluaran server pengembangan (`curl -i`), kecuali bila ditulis lain.

**400 — id tidak sesuai format** (`GET /api/v1/paper-tickets/%21`, diamati)

```
HTTP/1.1 400 Bad Request
content-type: application/problem+json

{"type":"about:blank","title":"Bad Request","status":400,"detail":"id tidak valid."}
```

**422 — catatan mengandung NUL** (`POST /api/v1/paper-tickets`, diamati)

```
HTTP/1.1 422 Unprocessable Content
content-type: application/problem+json

{"type":"about:blank","title":"Unprocessable Content","status":422,"detail":"Data tidak lolos validasi.",
 "errors":{"note":["Note must not contain NUL characters."]}}
```

**404 — tiket tidak ada** (`GET /api/v1/paper-tickets/cnonexistent0000000000`, dari kode, belum diamati)

```
HTTP/1.1 404 Not Found
content-type: application/problem+json

{"type":"about:blank","title":"Not Found","status":404,"detail":"Tiket cnonexistent0000000000 tidak ditemukan."}
```

**409 — tiket masih punya hasil** (`DELETE /api/v1/paper-tickets/seed-ticket-btc`, dari kode, belum diamati)

```
HTTP/1.1 409 Conflict
content-type: application/problem+json

{"type":"about:blank","title":"Conflict","status":409,"detail":"Tiket seed-ticket-btc masih punya 1 catatan hasil."}
```

Catatan: galat tak terduga (misalnya database tidak bisa dihubungi) saat ini dijawab 500 dengan **badan
kosong**, bukan Problem Details. Ini belum dibereskan. Lihat bagian 6.

## 4. Spesifikasi OpenAPI

- Tautan: [`docs/api/openapi.yaml`](../api/openapi.yaml) (OpenAPI 3.1.0). Dokumentasi HTML: `docs/api/index.html`.
- Konfigurasi lint: `redocly.yaml` (`extends: recommended`).

**Keluaran lint**

```
$ npx @redocly/cli lint docs/api/openapi.yaml
docs/api/openapi.yaml: validated in 15ms

Woohoo! Your API description is valid. 🎉
```

**Selisih antara spesifikasi dan kode, dan perbaikannya**

| Selisih yang ditemukan | Perbaikan |
|---|---|
| Tinjauan menemukan `symbol` di-trim sebelum dicek panjang dan polanya, sedangkan OpenAPI menyatakan aturan pada string mentah. | Deskripsi OpenAPI menyebut bahwa spasi di ujung dibuang. Kode tidak diubah. |
| `Location` dijelaskan sebagai URL absolut padahal relatif. | Deskripsi diubah menjadi URI relatif. |
| `PaperTicket.required` dan `PaperOutcome.required` tidak memuat field yang selalu ada (`note`, `closedAt`, `realizedFundingUsd`, `realizedPnlUsd`). | Ditambahkan ke daftar `required`. |
| Kueri berulang (`?side=bogus&side=long`) lolos dengan nilai terakhir. | Kode menolak kueri berulang dengan 400; dokumen tidak menyebutkannya. (Tercatat sebagai kekurangan dokumen.) |
| Angka kueri menerima `0x10`, `1e3`, `1.0`. | Kode hanya menerima digit desimal. Dokumen menyatakan "hanya digit desimal". |
| Karakter NUL di `note` lolos validasi dan kemungkinan menghasilkan 500. | Ditolak dengan 422 di kode dan dokumen. |
| 500 tidak tercantum di OpenAPI, dan badannya kosong. | **Belum diperbaiki.** Lihat bagian 6. |
| PUT dan OPTIONS (405, 204 dengan `Allow`) tidak tercantum. | Belum didokumentasikan. Hanya tercatat di bagian 1. |
| Tidak ada pemeriksaan `Content-Type`; tidak ada batas ukuran body. | **Belum diperbaiki.** Lihat bagian 6. |

## 5. Hasil Pengujian Manual

**Status: sebagian belum dijalankan.** Database Postgres belum tersedia di mesin pengembangan saat tabel
ini disusun. Kasus yang bergantung pada data (200, 201, 204, 404 dari data nyata, 409, dan seed) belum
diuji. Kolom "aktual" hanya diisi untuk kasus yang sudah dijalankan. Skrip untuk menjalankan semua kasus
ada di `docs/praktikum/assets/modul-08/kasus-uji.sh`.

| No | Permintaan | Status harapan | Status aktual | Lulus/gagal |
|---|---|---|---|---|
| 1 | GET `/paper-tickets` | 200 | belum dijalankan | belum |
| 2 | GET `/paper-tickets?side=long` | 200 | belum dijalankan | belum |
| 3 | GET `/paper-tickets?batas=500` | 400 | belum dijalankan (dijalankan dengan `batas=999`: 400) | belum |
| 4 | GET `/paper-tickets?side=bogus&side=long` | 400 | 400 | lulus |
| 5 | POST `/paper-tickets` body valid | 201 | belum dijalankan | belum |
| 6 | POST body `{"symbol":` | 400 | 400 | lulus |
| 7 | POST `confirmPaper: false` | 422 | belum dijalankan lewat HTTP (diuji lewat skema: ditolak) | belum |
| 8 | POST `symbol: "ab"` | 422 | belum dijalankan lewat HTTP (diuji lewat skema: ditolak) | belum |
| 9 | GET `/paper-tickets/%21` | 400 | 400 | lulus |
| 10 | GET `/paper-tickets/cnonexistent0000000000` | 404 | belum dijalankan | belum |
| 11 | GET `/paper-tickets/seed-ticket-btc` | 200 | belum dijalankan | belum |
| 12 | PATCH `/paper-tickets/seed-ticket-btc` `{"side":"short"}` | 200 | belum dijalankan | belum |
| 13 | PATCH `/paper-tickets/seed-ticket-btc` `{}` | 422 | 422 | lulus |
| 14 | PATCH id tidak ada | 404 | belum dijalankan | belum |
| 15 | GET `/paper-tickets/seed-ticket-btc/outcome` | 200 | belum dijalankan | belum |
| 16 | DELETE `seed-ticket-btc` (punya hasil) | 409 | belum dijalankan | belum |
| 17 | DELETE `seed-ticket-xrp` | 204 | belum dijalankan | belum |
| 18 | DELETE `seed-ticket-xrp` (kedua kali) | 404 | belum dijalankan | belum |
| 19 | PUT `/paper-tickets/seed-ticket-btc` | 405 | 405 | lulus |

Hasil saat ini: 5 dari 19 kasus dijalankan, dan kelimanya lulus. Persentase lulus untuk seluruh tabel belum
bisa dihitung. Target 90% belum tercapai dan belum bisa diklaim.

Tangkapan layar Bruno atau Thunder Client belum dibuat. Bukti yang ada: keluaran `curl -i` pada bagian 3
dan keluaran lint pada bagian 4.

## 6. Keputusan Teknis dan Kendala

**400 vs 422.** Lihat tabel di bagian 2. Alasan memisahkan keduanya: klien yang mengirim JSON rusak perlu tahu
bahwa permintaannya tidak bisa dibaca. Klien yang mengirim JSON valid dengan isi keliru perlu tahu field mana
yang salah, dan bagian `errors` pada 422 menyebutnya.

**409 pada DELETE.** Relasi `PaperOutcome` → `PaperTicket` memakai `onDelete: Restrict` (lihat Modul 6). Artinya
database menolak menghapus tiket yang masih punya hasil. Handler menghitung hasil lebih dulu dan menjawab 409
dengan jumlahnya. Jika ada yang menyisipkan hasil di antara hitung dan hapus, `P2003` tetap dipetakan ke 409.
Alternatif `Cascade` tidak dipilih karena akan menghapus catatan audit hasil diam-diam.

**Batas paginasi.** `batas` maksimum 50 agar satu permintaan tidak mengambil seluruh tabel. `halaman` maksimum
100000 agar offset `(halaman - 1) × batas` tetap dalam rentang 32-bit. Angka ini dipilih tanpa pengukuran
terhadap database; belum ada uji beban.

**Kendala yang belum diselesaikan:**
- Galat tak terduga menjadi 500 dengan badan kosong, bukan Problem Details. Ini tantangan opsional modul.
  Perbaikannya: membungkus setiap handler dan mengembalikan `problem(500, ...)` tanpa detail internal.
- Tidak ada pemeriksaan `Content-Type`. POST dengan `text/plain` diterima. API ini lokal dan hanya untuk
  paper trading, tetapi kekurangan ini perlu dicatat sebelum Modul 10 (autentikasi).
- Tidak ada batas ukuran body.
- Id bersifat buram, sehingga `abc` menjawab 404, bukan 400 seperti contoh di modul. Kasus 400 dipakai `%21`.
- Route dengan `confirmPaper` wajib `true` di API mengikuti gerbang Phase 0; ini menyimpang dari contoh body
  modul yang tidak punya field itu.
- `/outcome` mengembalikan `{ "data": null }` jika tiket belum punya hasil, karena relasinya 1:1 dan bukan daftar.

## 7. Catatan Pemanfaatan AI

**Digunakan: ya.** Kode, skema, dan dokumen ini dibuat dengan bantuan Claude (model AI). Bagian yang
dibantu: penulisan keempat berkas route dan `problem.ts`, skema Zod, `openapi.yaml`, `redocly.yaml`,
skrip `kasus-uji.sh`, serta dokumen ini.

**Alat dan perintah utama:**
- `npm run typecheck`, `npm run lint`, `npm test`, `npx next typegen`
- `npx @redocly/cli lint docs/api/openapi.yaml` dan `npx @redocly/cli build-docs`
- `curl -i` ke `http://localhost:8080/api/v1/paper-tickets` untuk kasus yang tidak butuh database
- Pemeriksaan skema dengan skrip Node terpisah (38 kasus, tidak disimpan di repositori)
- Tinjauan kedua oleh agen lain terhadap diff; temuannya diuji ulang, dan perbaikan yang masuk ada di bagian 4

**Cara memverifikasi:** setiap bagian kode dibaca ulang terhadap aturan modul sebelum commit. Keluaran tool
yang dikutip di dokumen ini disalin dari terminal, bukan dibuat ulang. Bagian yang belum diverifikasi ditandai
di bagian 3 dan 5.

**Yang harus saya pahami sendiri:** setiap handler, skema Zod, dan kode status pada API ini. Keputusan di
bagian 6 adalah keputusan saya dan akan saya jelaskan saat tinjau kode.
