/**
 * 文章发表时间（毫秒）。
 * 用 Notion date 映射出的 publishDate，其次 date.start_date。
 * 不用 lastEditedDate：迁入、改封面、改正文都会刷新最后编辑时间，不能当成发表日。
 */
export function getPublishedTime(post) {
  const publishDate = post?.publishDate
  if (typeof publishDate === 'number' && !Number.isNaN(publishDate)) {
    return publishDate
  }
  if (publishDate) {
    const time = new Date(publishDate).getTime()
    if (!Number.isNaN(time)) return time
  }
  const start = post?.date?.start_date
  if (start) {
    const time = new Date(start).getTime()
    if (!Number.isNaN(time)) return time
  }
  return 0
}

/** 发表日倒序。时间相同则保持原相对顺序（依赖稳定排序）。 */
export function compareByPublishDateDesc(a, b) {
  return getPublishedTime(b) - getPublishedTime(a)
}
