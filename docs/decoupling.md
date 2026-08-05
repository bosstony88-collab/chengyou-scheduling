# 去 Manus 化現況

這份文件記錄四個 Manus 平台整合點各自的解耦現況。前兩項（LLM、Cron）這次已經做完；後兩項（Storage、OAuth）分別是「幾乎不用動」跟「需要你先決定，我不能自己選」。

## ✅ LLM — 已解耦，不需要動程式碼

`server/_core/llm.ts` 的 `invokeLLM`/`listLLMModels` 講的本來就是標準 **OpenAI chat-completions 協定**（`messages`/`tools`/`tool_choice`/`response_format`），不是 Manus 專有格式。原本唯一跟 Manus 綁在一起的地方，是 `BUILT_IN_FORGE_API_URL` 沒設時會**悄悄**改打 `https://forge.manus.im`——這次拿掉了，沒設就直接丟清楚的設定錯誤（`server/_core/llm.ts` 的 `assertConfigured`，見 `server/llm.test.ts`）。

**要換掉 Manus 的 LLM 代理，只要改環境變數，不用碰程式碼：**

```
BUILT_IN_FORGE_API_URL=https://api.openai.com   # 直接用 OpenAI
BUILT_IN_FORGE_API_KEY=<OpenAI API key>
```

如果要用 Claude 或其他模型而不是 OpenAI，接一個 OpenAI 相容的代理（例如 OpenRouter、LiteLLM）一樣可以直接套用，Anthropic 自家的 Messages API 格式不是 OpenAI 相容格式，直接指過去會打不通，需要透過相容層。

用到的功能：面試 LLM-as-a-Judge 評分（`server/routers/recruitment.ts` 的 `interviews.generateScore`）。

## ✅ Cron — 已解耦，雙路徑並存

`/api/scheduled/dailyDigest` 現在有兩條獨立的驗證路徑（`server/_core/cronAuth.ts` 的 `authorizeCronRequest`），互不影響：

1. **Manus Heartbeat**（原有路徑，沒動）：Manus 平台代管的排程系統呼叫，走 Manus session cookie 驗證。
2. **共享密鑰**（新增）：設定 `CRON_SECRET` 環境變數，任何排程器（GitHub Actions、Vercel Cron、單純 crontab 裡的 `curl`）只要在 request header 帶 `x-cron-secret: <同樣的值>` 就能觸發，完全不需要 Manus session。

已經放了一份範例 workflow（`.github/workflows/daily-digest.yml`），部署後只要在 repo 設定兩個 secret（`APP_URL`＝部署後的網址、`CRON_SECRET`＝跟伺服器端環境變數同一個值）就能用。沒設定之前這個 workflow 會自己跳過，不會每天寄失敗通知信。

## ⚠️ Storage — 目前幾乎沒在用，但有一個真的會斷的連結

搜過整個 `client/src` 跟 `server`，**沒有任何功能會呼叫 `storagePut()` 上傳檔案**——`teacherContracts`/`teacherCertificates` 的 `fileUrl` 欄位目前都是空的，沒有上傳介面。真正在用 Manus storage 的地方只有一處：

`client/src/pages/Home.tsx`（第 145、154 行）首頁的「排課系統操作手冊」下載連結，指向 `/manus-storage/scheduling-system-manual_f371ac8f.pdf`——這是一個已經上傳到 Manus storage 的 PDF 檔案。**完全離開 Manus 平台之後，`registerStorageProxy` 這條代理路徑會失效，這個連結會變成 404。**

處理方式（挑一個，這次沒有 Manus 帳號存取權，沒辦法幫你先下載下來）：
- 如果這份 PDF 跟站內的 `/help` 操作手冊頁面內容重複，直接砍掉這兩個下載連結最省事。
- 如果要保留下載功能，需要你自己從 Manus 專案裡把這份 PDF 存出來，改放到 `client/public/`（小檔案可以，README 裡對這點有寫）或未來接的正式檔案儲存（S3/R2），再把連結指過去。

## 🔴 OAuth — 唯一的硬性阻礙，需要你先決定

登入機制完全綁在 Manus OAuth（`server/_core/oauth.ts`、`server/_core/sdk.ts`），這是目前**唯一**真的會讓整站掛掉的 Manus 依賴——換掉它會影響現職所有人怎麼登入，不是我能自己決定的技術選型。之前問過部署平台跟登入方式想確認方向，還沒收到回覆，先不動這塊，避免貿然換掉唯一還能用的驗證機制。

需要你決定的三件事：
1. **登入方式**：自建 Email+密碼？接 Google OAuth（如果分校人員都有 Google/Workspace 帳號）？
2. **部署平台**：Vercel（有內建 Cron，適合中小型專案）？自己的 VPS/Railway/Render？
3. **正式資料庫**：現有的 MySQL/TiDB 連線資訊，還是要換成新的（PlanetScale/Neon 等）？

這三個決定好之後，OAuth 置換、正式環境變數清單、部署腳本都可以照著做，不會是憑空猜測。
