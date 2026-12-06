# 按需 ISR 重新验证

NotionNext 页面使用 ISR。间隔由 `NEXT_PUBLIC_REVALIDATE_SECOND` 决定，未设置时默认 60 秒。需要立刻看到 Notion 修改时，调用 `POST /api/revalidate`。4.11.0 起，这个接口按批重建页面，并在清理数据时更换缓存版本，避免把旧的 Notion 数据再写进新页面。

维护协议的完整说明见 [数据缓存与页面重建](../../developer/CACHE_MAINTENANCE.zh-CN.md)。

## 接口

| 项 | 值 |
| --- | --- |
| URL | `/api/revalidate` |
| 方法 | `POST` |
| 请求头 | `Authorization`（scheme：`Bearer`） |
| JSON 正文字段 | `token` |
| 环境变量 | `REVALIDATION_TOKEN` |
| 函数时长 | `maxDuration` 60 秒，兼容未启用 Fluid Compute 的 Hobby 计划 |

`Authorization` 和正文字段 `token` 二选一。查询字符串中的令牌会被忽略。令牌只配置在托管环境的环境变量中，不写入 `blog.config.js`、仓库、日志或接口响应。

未配置 `REVALIDATION_TOKEN` 时返回 503。令牌不匹配时返回 401。

## 要刷新的路径

| 字段 | 含义 |
| --- | --- |
| `path` | 一个站内路径 |
| `paths` | 路径字符串数组，1 至 500 条 |
| `all` | `true` 时先清理数据缓存，再收集新旧文章、首页、归档、分类、标签、搜索和列表分页 |
| `invalidateData` | `true` 时更换数据缓存版本。单页请求默认不清理数据缓存 |
| `batchSize` | 本批最多重建的路径数，整数 1 至 50，默认 25 |

省略目标时只刷新 `/`。路径必须是本站相对路径，不能是外链、`/api` 路径或带查询字符串的地址。

`all: true` 不能与 `invalidateData: false` 同时使用。响应里的 `remainingPaths` 是还没开始重建的路径。全部成功且没有剩余时返回 200；本批成功但仍有剩余时返回 202。续传时只发送剩余 `paths`，不要再次发送 `all` 或 `invalidateData`。

## 缓存间隔

代码读取的是 `NEXT_PUBLIC_REVALIDATE_SECOND`。配置键名叫 `NEXT_REVALIDATE_SECOND`。这两项都不是按需刷新的前提。

## 相关

- [数据缓存与页面重建](../../developer/CACHE_MAINTENANCE.zh-CN.md)
- [关于站点缓存](./cache-of-notion-next.md)
- [全站功能与配置索引](../reference/features.md)
