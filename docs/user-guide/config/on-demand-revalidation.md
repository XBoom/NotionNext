# 按需 ISR 重新验证

NotionNext 页面使用 ISR。间隔由 `NEXT_PUBLIC_REVALIDATE_SECOND` 决定，未设置时 `blog.config.js` 里的默认值是 60 秒。需要立刻看到 Notion 修改时，调用下面的接口刷新指定路径，不必整站重新部署。

该接口兼容当前 4.10.3 / Next.js 14 的 Pages Router，不依赖新的框架版本。

## 接口

| 项 | 值 |
| --- | --- |
| URL | `/api/revalidate` |
| 方法 | `POST` |
| 请求头 | `Authorization`（scheme：`Bearer`） |
| JSON 正文字段 | `token` |
| 环境变量 | `REVALIDATION_TOKEN` |

`Authorization` 和正文字段 `token` 二选一。不要把令牌放在查询字符串里。令牌只配置在托管环境的环境变量中，不要写入仓库、日志或页面配置。

未配置 `REVALIDATION_TOKEN` 时接口返回 503，不会刷新页面。令牌不匹配时返回 401。

## 要刷新的路径

JSON 正文还可以带这些字段（都不是密钥）：

| 字段 | 含义 |
| --- | --- |
| `path` | 一个站内路径，例如 `/` 或 `/archive` |
| `paths` | 路径字符串数组，最多 20 条 |
| `all` | `true` 时额外刷新 `/`、`/archive`、`/category`、`/tag`、`/search` |

三个字段都省略时，只刷新 `/`。路径必须是本站相对路径，不能带查询字符串，也不能是外链。

多语言站点上，默认语言用页面路径本身；其它语言在路径前加上该语言前缀。

## 缓存间隔要不要单独配置

代码读取的是 `NEXT_PUBLIC_REVALIDATE_SECOND`。配置键名叫 `NEXT_REVALIDATE_SECOND`，单独设置不带 `NEXT_PUBLIC_` 前缀的 `NEXT_REVALIDATE_SECOND` 不会改变间隔。

这两项都不是按需刷新的前提。保持默认 60 秒即可先使用本接口；确认令牌可用之后，如果希望减少定时再生，再把 `NEXT_PUBLIC_REVALIDATE_SECOND` 调大。

## 相关

- [关于站点缓存](./cache-of-notion-next.md)
- [全站功能与配置索引](../reference/features.md)
