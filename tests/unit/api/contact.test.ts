import { describe, it, expect, vi, beforeEach } from 'vitest'

// vi.hoisted ensures mockSend is accessible inside the vi.mock factory (which is hoisted above imports)
const mockSend = vi.hoisted(() => vi.fn())

vi.mock('resend', () => ({
  Resend: class {
    emails = { send: mockSend }
  },
}))

import { POST } from '@/app/api/contact/route'

const makeRequest = (body: unknown) =>
  new Request('http://localhost/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

beforeEach(() => {
  vi.clearAllMocks()
  mockSend.mockResolvedValue({ data: { id: 'email-id-123' }, error: null })
})

describe('POST /api/contact — validation', () => {
  it('returns 400 when name is missing', async () => {
    const res = await POST(
      makeRequest({ email: 'test@example.com', message: 'Hello' })
    )
    expect(res.status).toBe(400)
    const body = await res.json()
    expect(body.error).toContain('必要項目')
  })

  it('returns 400 when email is missing', async () => {
    const res = await POST(
      makeRequest({ name: 'Azuma', message: 'Hello' })
    )
    expect(res.status).toBe(400)
    const body = await res.json()
    expect(body.error).toContain('必要項目')
  })

  it('returns 400 when message is missing', async () => {
    const res = await POST(
      makeRequest({ name: 'Azuma', email: 'test@example.com' })
    )
    expect(res.status).toBe(400)
    const body = await res.json()
    expect(body.error).toContain('必要項目')
  })

  it('returns 400 when all required fields are empty strings', async () => {
    const res = await POST(
      makeRequest({ name: '', email: '', message: '' })
    )
    expect(res.status).toBe(400)
  })
})

describe('POST /api/contact — successful submission', () => {
  it('returns 200 with success:true when all required fields are present', async () => {
    const res = await POST(
      makeRequest({
        name: 'Azuma',
        email: 'azuma@example.com',
        message: 'I want a website',
        budget: '50万円',
        timeline: '3ヶ月',
      })
    )
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.success).toBe(true)
  })

  it('sends two emails: one to customer, one to admin', async () => {
    await POST(
      makeRequest({
        name: 'Azuma',
        email: 'azuma@example.com',
        message: 'I want a website',
      })
    )
    expect(mockSend).toHaveBeenCalledTimes(2)
  })

  it('sends customer email to the submitted address', async () => {
    await POST(
      makeRequest({
        name: 'Azuma',
        email: 'azuma@example.com',
        message: 'I want a website',
      })
    )
    const firstCall = mockSend.mock.calls[0][0]
    expect(firstCall.to).toContain('azuma@example.com')
    expect(firstCall.subject).toContain('お問い合わせを受け付けました')
  })
})

describe('POST /api/contact — email recipients and content', () => {
  it('sends admin notification to info@noe-shiftica.com', async () => {
    await POST(
      makeRequest({
        name: 'Azuma',
        email: 'azuma@example.com',
        message: 'I want a website',
      })
    )
    // Second call is the admin notification
    const adminCall = mockSend.mock.calls[1][0]
    expect(adminCall.to).toContain('info@noe-shiftica.com')
  })

  it('admin email subject contains the sender name', async () => {
    await POST(
      makeRequest({
        name: 'Azuma Okumura',
        email: 'azuma@example.com',
        message: 'I want a website',
      })
    )
    const adminCall = mockSend.mock.calls[1][0]
    expect(adminCall.subject).toContain('Azuma Okumura')
  })

  it('customer email subject contains the receipt confirmation phrase', async () => {
    await POST(
      makeRequest({
        name: 'Azuma',
        email: 'azuma@example.com',
        message: 'Hello',
      })
    )
    const customerCall = mockSend.mock.calls[0][0]
    expect(customerCall.subject).toContain('お問い合わせを受け付けました')
  })

  it('includes optional budget and timeline in customer email body', async () => {
    await POST(
      makeRequest({
        name: 'Azuma',
        email: 'azuma@example.com',
        message: 'Hello',
        budget: '100万円',
        timeline: '6ヶ月',
      })
    )
    const customerCall = mockSend.mock.calls[0][0]
    expect(customerCall.html).toContain('100万円')
    expect(customerCall.html).toContain('6ヶ月')
  })

  it('shows 未定 for budget and timeline when omitted', async () => {
    await POST(
      makeRequest({
        name: 'Azuma',
        email: 'azuma@example.com',
        message: 'Hello',
        // budget and timeline intentionally omitted
      })
    )
    const customerCall = mockSend.mock.calls[0][0]
    expect(customerCall.html).toContain('未定')
  })
})

describe('POST /api/contact — Resend error handling', () => {
  it('returns 500 when customer email send fails', async () => {
    mockSend.mockResolvedValueOnce({
      data: null,
      error: { message: 'Send failed' },
    })

    const res = await POST(
      makeRequest({
        name: 'Azuma',
        email: 'azuma@example.com',
        message: 'Hello',
      })
    )
    expect(res.status).toBe(500)
    const body = await res.json()
    expect(body.error).toContain('自動返信メール')
  })

  it('returns 500 when admin email send fails', async () => {
    // First call (customer) succeeds, second call (admin) fails
    mockSend
      .mockResolvedValueOnce({ data: { id: 'c-id' }, error: null })
      .mockResolvedValueOnce({ data: null, error: { message: 'Admin fail' } })

    const res = await POST(
      makeRequest({
        name: 'Azuma',
        email: 'azuma@example.com',
        message: 'Hello',
      })
    )
    expect(res.status).toBe(500)
    const body = await res.json()
    expect(body.error).toContain('管理者宛')
  })
})

describe('POST /api/contact — abuse protection', () => {
  const withIp = (body: unknown, ip: string) =>
    new Request('http://localhost/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': `${ip}, 10.0.0.1` },
      body: JSON.stringify(body),
    })

  it('escapes HTML in every user-supplied value', async () => {
    await POST(
      makeRequest({
        name: '<img src=x onerror=alert(1)>',
        email: 'victim@example.com',
        message: '<a href="https://evil.example">click</a>',
        budget: '<b>1</b>',
        hearingData: { data: { q1: ['<script>x</script>'] }, subData: { q1: { '<script>x</script>': '<i>sub</i>' } } },
      })
    )
    for (const call of mockSend.mock.calls) {
      const html: string = call[0].html
      expect(html).not.toMatch(/<img|<a href|<script|<b>1|<i>sub/)
      expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;')
    }
  })

  it('rejects malformed email addresses', async () => {
    const res = await POST(makeRequest({ name: 'A', email: 'not-an-email', message: 'hi' }))
    expect(res.status).toBe(400)
    expect(mockSend).not.toHaveBeenCalled()
  })

  it('does not leak provider error details', async () => {
    mockSend.mockResolvedValueOnce({ data: null, error: { message: 'internal key info' } })
    const res = await POST(makeRequest({ name: 'A', email: 'a@example.com', message: 'hi' }))
    expect(JSON.stringify(await res.json())).not.toContain('internal key info')
  })

  it('rate-limits repeated submissions from the same IP', async () => {
    const body = { name: 'A', email: 'a@example.com', message: 'hi' }
    const statuses: number[] = []
    for (let i = 0; i < 6; i++) statuses.push((await POST(withIp(body, '203.0.113.9'))).status)
    expect(statuses.slice(0, 5)).toEqual([200, 200, 200, 200, 200])
    expect(statuses[5]).toBe(429)
    expect((await POST(withIp(body, '203.0.113.10'))).status).toBe(200)
  })
})
