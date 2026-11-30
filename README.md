# ziwei-doushu

紫微斗数排盘与解盘 Claude Code skill。

- 排盘：`scripts/paipan.js`（基于 [iztro](https://github.com/SylarLong/iztro)），支持公历/农历、真太阳时校正、时辰不明速查、大限/流年/流月（斗君法）
- 解盘：`SKILL.md` 的六层流程 + `references/` 学科资料（原理、源流、排盘原理、四化原理、流派方法、星曜宫位、古籍赋文）

## 安装

```bash
git clone <this repo> ~/.claude/skills/ziwei-doushu
cd ~/.claude/skills/ziwei-doushu/scripts && npm install
node paipan.js --date 1998-06-15 --time 13:20 --gender 女 --lon 120.15
```

古籍赋文目前只收录了可核验原文的《太微赋》节选，其余篇目待补。
