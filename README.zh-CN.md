# env-drift

`env-drift` 是一个零依赖 Node.js CLI，用来检查 `.env` 和 `.env.example` 是否同步。

它解决的是一个真实团队里很常见的小痛点：有人新增了环境变量，却忘了更新样例文件，导致其他开发者拉代码后跑不起来。

## 能做什么

- 检查缺失变量、未记录变量、重复变量和格式错误。
- 支持 `--require-values`，用于本地冒烟检查。
- 支持 `--json`，方便接入 CI 或自定义报告。
- 支持 `--init`，可以从 `.env` 生成安全的 `.env.example`，不会复制真实密钥值。
- 没有运行时依赖。

## 使用

```bash
npm install --save-dev env-drift

env-drift
env-drift --env .env.local --example .env.example
env-drift --require-values
env-drift --allow-extra
env-drift --json
env-drift --init
```

默认会比较 `.env.example` 和 `.env`：

- `.env.example` 里声明的 key 必须出现在 `.env`。
- `.env` 里的 key 也必须写进 `.env.example`。
- 空值默认允许；加上 `--require-values` 后会报错。

## 开发

```bash
npm test
npm run smoke
```

## 上传到 GitHub 前建议

1. 修改 `package.json` 里的 `author`。
2. 根据你的账号决定是否改包名。
3. 在 GitHub 创建空仓库后推送：

```bash
git init
git add .
git commit -m "Initial release"
git branch -M main
git remote add origin https://github.com/<your-name>/env-drift.git
git push -u origin main
```

## 协议

MIT
