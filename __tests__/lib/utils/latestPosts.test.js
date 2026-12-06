import {
  compareByPublishDateDesc,
  getPublishedTime
} from '@/lib/utils/latestPosts'

const day = iso => new Date(iso).getTime()

describe('getPublishedTime', () => {
  it('uses publishDate and ignores a newer lastEditedDate', () => {
    const post = {
      title: '微服务-12-自适应降载',
      publishDate: day('2021-08-07'),
      publishDay: '2021-8-7',
      lastEditedDate: day('2026-12-06'),
      lastEditedDay: '2026-12-6',
      date: { start_date: '2021-08-07' }
    }

    expect(getPublishedTime(post)).toBe(day('2021-08-07'))
  })

  it('falls back to Notion date.start_date when publishDate is missing', () => {
    expect(
      getPublishedTime({
        date: { start_date: '2021-08-07' },
        lastEditedDate: day('2026-12-06')
      })
    ).toBe(day('2021-08-07'))
  })
})

describe('compareByPublishDateDesc', () => {
  it('ranks by publish day, not last edited day', () => {
    const posts = [
      {
        id: 'micro-12',
        title: '微服务-12-自适应降载',
        publishDate: day('2021-08-07'),
        publishDay: '2021-8-7',
        lastEditedDate: day('2026-12-06')
      },
      {
        id: 'micro-02',
        title: '微服务-02-一致性Hash',
        publishDate: day('2021-07-28'),
        publishDay: '2021-7-28',
        lastEditedDate: day('2026-12-06')
      },
      {
        id: 'goroutine',
        title: 'Goroutine',
        publishDate: day('2025-04-24'),
        publishDay: '2025-4-24',
        lastEditedDate: day('2025-08-28')
      },
      {
        id: 'micro-08',
        title: '微服务-08-服务管理',
        publishDate: day('2021-08-03'),
        publishDay: '2021-8-3',
        lastEditedDate: day('2026-12-06')
      }
    ]

    const titles = [...posts].sort(compareByPublishDateDesc).map(post => post.title)

    expect(titles).toEqual([
      'Goroutine',
      '微服务-12-自适应降载',
      '微服务-08-服务管理',
      '微服务-02-一致性Hash'
    ])
  })
})
