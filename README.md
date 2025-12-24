# 错题收藏（前端本地版）

一个纯前端、可离线使用的错题收藏网页：按 **语文 / 数学 / 英语 / 科学** 分类，支持手动录入、拍照/上传图片、本地保存，以及导入/导出 JSON 备份。

## 功能

- 分类：语文、数学、英语、科学
- 手动录入：标题、题目内容、你的答案、解析、标签
- 图片：手机端可直接“拍照/相册”导入（基于浏览器文件选择）
- 保存：默认使用浏览器 `localStorage`
- 备份：导出 JSON 文件；导入 JSON 文件可合并

> 说明：当前版本把图片也存成 DataURL 放进 `localStorage`，图片太大时可能导致存储超限。后续可升级为 IndexedDB（更适合存大量图片）。

## 开发

```powershell
npm install
npm run dev
```

## 构建

```powershell
npm run build
npm run preview
```

## 部署到 GitHub Pages（仓库：Cuotiben）

本项目已内置 GitHub Pages 部署配置：

- `vite.config.ts` 已设置 `base: '/Cuotiben/'`（确保资源路径在 Pages 下正确）
- `.github/workflows/deploy-pages.yml` 会在推送到 `main` 分支时自动构建并发布

发布步骤：

1. 把代码推送到 GitHub 仓库（分支名为 `main`）
2. 进入 GitHub 仓库页面 → **Settings** → **Pages**
3. 在 **Build and deployment** 里选择 **Source: GitHub Actions**
4. 等待 Actions 跑完后，访问：
	- `https://<你的GitHub用户名>.github.io/Cuotiben/`

> 注意：这是纯前端应用，错题数据保存在浏览器本地（localStorage），不同设备/浏览器之间不会自动同步；需要用“导出备份/导入备份”来迁移。

## 测试

```powershell
npm test
```
