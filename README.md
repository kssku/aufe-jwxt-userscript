# aufe-jwxt-userscript

安徽财经大学教务系统美化 + 自动评教（UserScript）。

通过 **GitHub Release → Greasy Fork webhook** 自动发布，不发版本时不需要手点任何按钮。

## 目录

```
aufe-jwxt-beautify.user.js   # 脚本本体，文件名必须保持这个（GF sync URL 末段）
scripts/release.sh           # 一键发版（创建 release + 上传 asset + 校验直链）
```

## 发版流程

```bash
# 1. 改脚本，升 @version（例如 5.0 → 5.0.1）
vim aufe-jwxt-beautify.user.js

# 2. 提交并推送
git add -A && git commit -m "fix: xxx" && git push

# 3. 发 release（tag 自动取脚本里的 @version）
GH_TOKEN=ghp_xxx ./scripts/release.sh
#    草稿试跑：./scripts/release.sh --draft   （draft 不会成为 latest）
```

`release.sh` 会依次：校验版本号与工作区 → POST 建 release → 上传同名 asset → `curl` 校验
`releases/latest/download/...` 返回 200。GF 收到 webhook 后自动同步。

## Greasy Fork 端配置（Release 方式）

1. 脚本「管理」页 → **设置同步** → 填：

   ```
   https://github.com/kssku/aufe-jwxt-userscript/releases/latest/download/aufe-jwxt-beautify.user.js
   ```

2. 账号 webhook（`https://api.greasyfork.org/zh-CN/users/1605945-kssku/webhook`）：
   - Content type `application/json`，Secret 留空
   - 事件选 **Let me select individual events** → 取消 Pushes → 勾 **Releases**
   - Active ✓

## 坑位备忘

- **@version 必须递增**，否则 GF 报 “Version is not greater than …” 拒绝更新
- asset **文件名必须与 sync URL 末段完全一致**，不能用自动生成的 source zip
- 仓库必须 **public**，GF 匿名拉 raw
- `prerelease` / `draft` 不会成为 `latest`，正式发布别勾
- 改 README 不会触发脚本更新（release 事件只看 assets）
- GF 发布时会自动注入 `@downloadURL/@updateURL`，脚本头里不要手写死

## 许可

自用脚本，按原样提供。
