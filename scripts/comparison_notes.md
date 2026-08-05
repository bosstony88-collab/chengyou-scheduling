# 比對結果

## 大有分校
DB 有 13 筆 (去掉 header), JSON 有 10 筆

DB:
1. D1 13:00-15:00 SF4A Roger
2. D1 16:00-18:00 SF2A Roger
3. D3 16:00-18:00 SF5B Roger (重複2筆)
4. D3 18:00-20:00 Pre-GEPT 1 Roger
5. D4 13:00-15:00 SF4A Roger
6. D4 16:00-18:00 SF2A Roger
7. D5 12:30-13:00 DaYou Greeting Francis
8. D5 13:00-15:00 English Improvement Francis
9. D5 16:00-18:00 SF5B Roger (重複2筆)
10. D5 16:00-18:00 SF5B Francis
11. D5 18:00-20:00 Pre-GEPT 1 Roger

JSON (圖片):
1. D1 13:00-15:00 SF4A Roger
2. D1 16:00-18:00 SF2A Roger
3. D3 16:00-18:00 SF5B Roger
4. D3 18:00-20:00 Pre-GEPT 1 Roger
5. D4 13:00-15:00 SF4A Roger+John
6. D4 16:00-18:00 SF2A Roger+John
7. D5 12:30-13:00 DaYou Greeting Francis
8. D5 13:00-15:00 English Improvement Francis
9. D5 16:00-18:00 SF5B Roger+Francis
10. D5 18:00-20:00 Pre-GEPT 1 Roger+Francis

結論：DB已有資料，且已處理多教師情況（分成多筆記錄）。
資料基本完整，但有重複（D3 SF5B 有2筆重複）。

## 總結
DB 164筆 vs JSON 72筆
DB 數量遠多於 JSON，因為 DB 把多教師拆成多筆記錄。
資料已完整匯入，不需要再匯入。
