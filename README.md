# Frame Dispatch 製片中心

離線規劃影片製作。輸入大綱與委託目的，選擇主責片型和協作部門，產生分工、交付欄位及驗收表。支援介紹片、短劇、廣告、MV 等十種片型。

## 作為 Skill 使用

儲存庫根目錄就是一個 Skill。下載後將含有 [SKILL.md](SKILL.md) 的資料夾命名為 `frame-dispatch`，連同工具一起放入所用助手的技能目錄。Codex 可放在 `~/.codex/skills/frame-dispatch/`，Claude Code 可放在 `~/.claude/skills/frame-dispatch/`。已有同名資料夾時先比對版本。

在新工作階段試用以下指令。Claude Code 將開頭換成 `/frame-dispatch`。

> $frame-dispatch 請將「兩位學生用不同摺法做紙飛機，比較飛行距離」拆成 30 秒介紹片的分鏡工作單，標出待實測的數據。

## 網頁試用

下載後解壓，直接用瀏覽器開啟 index.html，按範例按鈕試用。頁面重新整理後輸入會清空。下載的製作單包含輸入原文，請在儲存庫外保管。

## 命令列

使用 Node.js 22 或更新版本，無需安裝套件。下列指令會在暫存目錄建立示例工作單。

```sh
demo=$(mktemp -d)
printf '%s\n' '比較兩種紙飛機的翼展。' > "$demo/draft.md"
node dispatch.cjs "$demo/draft.md" --type 介紹片 --out "$demo/plan"
node --test factory.test.cjs
```

在輸出目錄填寫分鏡組及拍攝組 CSV、鏡頭.json 和驗收.json，執行 `node dispatch.cjs --check "$demo/plan"`。初始表單留白，檢查會指出待補欄位。僅檢查可信任的本機工作包。驗收程式核對紀錄與檔案，內容品質及素材授權仍須人工確認。

拍攝組的「核算規格」可填「固定幀率」，以生成秒數乘幀率四捨五入核對預計與實際幀數。變動幀率請填「不適用」並另行核實。

## 維護

提交前檢查差異並執行測試。範例請用虛構資料，勿提交實際委託、人物資訊、金鑰或素材。預設僅追蹤列入 .gitignore 例外的核心檔案。
