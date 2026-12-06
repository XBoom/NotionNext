import { renderToStaticMarkup } from 'react-dom/server.node'
import LatestPostsGroupMini from '@/themes/heo/components/LatestPostsGroupMini'

jest.mock('next/router', () => ({
  useRouter: () => ({ asPath: '/' })
}))

jest.mock('@/components/LazyImage', () => ({
  __esModule: true,
  default: () => <span data-testid='lazy-image' />
}))

jest.mock('@/components/SmartLink', () => ({
  __esModule: true,
  default: ({ children, href, title, passHref, ...props }) => (
    <a href={href} title={title} {...props}>
      {children}
    </a>
  )
}))

jest.mock('@/lib/config', () => ({
  siteConfig: () => ''
}))

jest.mock('@/lib/global', () => ({
  useGlobal: () => ({
    locale: { COMMON: { LATEST_POSTS: '最新发布' } }
  })
}))

describe('heo LatestPostsGroupMini', () => {
  it('shows publishDay instead of lastEditedDay', () => {
    const html = renderToStaticMarkup(
      <LatestPostsGroupMini
        siteInfo={{}}
        latestPosts={[
          {
            id: 'micro-12',
            title: '微服务-12-自适应降载',
            href: '/article/legacy-microservices-2021-08-07',
            slug: 'legacy-microservices-2021-08-07',
            publishDay: '2021-8-7',
            lastEditedDay: '2026-12-6',
            date: { start_date: '2021-08-07' }
          }
        ]}
      />
    )

    expect(html).toContain('微服务-12-自适应降载')
    expect(html).toContain('2021-8-7')
    expect(html).not.toContain('2026-12-6')
  })
})
