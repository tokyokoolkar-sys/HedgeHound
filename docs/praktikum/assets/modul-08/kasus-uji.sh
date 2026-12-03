#!/usr/bin/env bash
# Kasus uji manual Modul 8 (Git Bash). Jalankan dari akar repo dengan dev server aktif di :8080.
# Prasyarat: `npx prisma db seed` sudah dijalankan. Kasus DELETE menghapus seed-ticket-xrp;
# jalankan `npx prisma db seed` lagi untuk memulihkannya.
API="http://localhost:8080/api/v1/paper-tickets"
J="Content-Type: application/json"
OUT="docs/praktikum/assets/modul-08/hasil-uji.txt"

uji() { # uji NO HARAPAN KETERANGAN -- curl args...
  local no="$1" harapan="$2" ket="$3"; shift 3
  local aktual; aktual=$(curl -s -o /dev/null -w "%{http_code}" "$@")
  local lulus="gagal"; [ "$aktual" = "$harapan" ] && lulus="lulus"
  printf "%s\t%s\t%s\t%s\t%s\n" "$no" "$ket" "$harapan" "$aktual" "$lulus" | tee -a "$OUT"
}

: > "$OUT"
printf "No\tPermintaan\tHarapan\tAktual\tHasil\n" | tee -a "$OUT"

uji 1 200 "GET daftar"                         "$API"
uji 2 200 "GET daftar side=long"               "$API?side=long"
uji 3 400 "GET batas=500"                      "$API?batas=500"
uji 4 400 "GET side=bogus&side=long (berulang)" "$API?side=bogus&side=long"
uji 5 201 "POST valid"                         -X POST "$API" -H "$J" -d '{"symbol":"LTC","side":"long","notionalUsd":100,"leverage":1,"holdHours":8,"confirmPaper":true}'
uji 6 400 "POST body bukan JSON"               -X POST "$API" -H "$J" -d '{"symbol":'
uji 7 422 "POST confirmPaper false"            -X POST "$API" -H "$J" -d '{"symbol":"LTC","side":"long","notionalUsd":100,"leverage":1,"holdHours":8,"confirmPaper":false}'
uji 8 422 "POST symbol 'ab' kecil"             -X POST "$API" -H "$J" -d '{"symbol":"ab","side":"long","notionalUsd":100,"leverage":1,"holdHours":8,"confirmPaper":true}'
uji 9 400 "GET id %21 (format salah)"          "$API/%21"
uji 10 404 "GET id tidak ada"                  "$API/cnonexistent0000000000"
uji 11 200 "GET seed-ticket-btc"               "$API/seed-ticket-btc"
uji 12 200 "PATCH side=short"                  -X PATCH "$API/seed-ticket-btc" -H "$J" -d '{"side":"short"}'
uji 13 422 "PATCH body {}"                     -X PATCH "$API/seed-ticket-btc" -H "$J" -d '{}'
uji 14 404 "PATCH id tidak ada"                -X PATCH "$API/cnonexistent0000000000" -H "$J" -d '{"side":"long"}'
uji 15 200 "GET outcome seed-ticket-btc"       "$API/seed-ticket-btc/outcome"
uji 16 409 "DELETE seed-ticket-btc (punya hasil)" -X DELETE "$API/seed-ticket-btc"
uji 17 204 "DELETE seed-ticket-xrp"           -X DELETE "$API/seed-ticket-xrp"
uji 18 404 "DELETE seed-ticket-xrp lagi"       -X DELETE "$API/seed-ticket-xrp"
uji 19 405 "PUT item"                          -X PUT "$API/seed-ticket-btc"
echo "Hasil tersimpan di $OUT"
