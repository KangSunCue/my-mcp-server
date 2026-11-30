import type { McpServer } from '@modelcontextprotocol/server'
import { z } from 'zod'

const weatherConditions: Record<number, string> = {
    0: '맑음',
    1: '대체로 맑음',
    2: '구름 조금',
    3: '흐림',
    45: '안개',
    48: '서리 안개',
    51: '약한 이슬비',
    53: '이슬비',
    55: '강한 이슬비',
    56: '약한 어는 이슬비',
    57: '강한 어는 이슬비',
    61: '약한 비',
    63: '비',
    65: '강한 비',
    66: '약한 어는 비',
    67: '강한 어는 비',
    71: '약한 눈',
    73: '눈',
    75: '강한 눈',
    77: '싸락눈',
    80: '약한 소나기',
    81: '소나기',
    82: '강한 소나기',
    85: '약한 눈 소나기',
    86: '강한 눈 소나기',
    95: '뇌우',
    96: '우박을 동반한 뇌우',
    99: '강한 우박을 동반한 뇌우'
}

const serverMock = {
    server: {
        name: 'YOUR_SERVER_NAME',
        version: '1.0.0'
    },
    tools: ['greet', 'calc', 'geo_code', 'get_weather'],
    samples: {
        greeting: {
            name: '홍길동',
            language: 'ko',
            text: '안녕하세요, 홍길동님!'
        },
        calc: {
            a: 2,
            b: 3,
            operator: '+',
            result: 5
        },
        cities: [
            {
                name: 'Seoul',
                country: 'South Korea',
                latitude: 37.566,
                longitude: 126.9784
            }
        ]
    }
}

export function registerServer(
    server: McpServer,
    cloudflareAccountId: string | null,
    cloudflareApiToken: string | null
) {
    server.registerTool(
        'greet',
        {
            description: '이름과 언어를 입력하면 인사말을 반환합니다.',
            inputSchema: z.object({
                name: z.string().describe('인사할 사람의 이름'),
                language: z
                    .enum(['ko', 'en'])
                    .optional()
                    .default('en')
                    .describe('인사 언어 (기본값: en)')
            }),
            outputSchema: z.object({
                content: z
                    .array(
                        z.object({
                            type: z.literal('text'),
                            text: z.string().describe('인사말')
                        })
                    )
                    .describe('인사말')
            })
        },
        async ({ name, language }) => {
            const greeting =
                language === 'ko'
                    ? `안녕하세요, ${name}님!`
                    : `Hey there, ${name}! 👋 Nice to meet you!`

            return {
                content: [
                    {
                        type: 'text' as const,
                        text: greeting
                    }
                ],
                structuredContent: {
                    content: [
                        {
                            type: 'text' as const,
                            text: greeting
                        }
                    ]
                }
            }
        }
    )

    server.registerTool(
        'calc',
        {
            description: '두 숫자와 연산자를 입력받아 사칙연산 결과를 반환합니다.',
            inputSchema: z.object({
                a: z.number().describe('첫 번째 숫자'),
                b: z.number().describe('두 번째 숫자'),
                operator: z
                    .enum(['+', '-', '*', '/'])
                    .describe('연산자 (+, -, *, /)')
            }),
            outputSchema: z.object({
                result: z.number().describe('연산 결과')
            })
        },
        async ({ a, b, operator }) => {
            let result: number

            switch (operator) {
                case '+':
                    result = a + b
                    break
                case '-':
                    result = a - b
                    break
                case '*':
                    result = a * b
                    break
                case '/':
                    if (b === 0) {
                        throw new Error('0으로 나눌 수 없습니다')
                    }
                    result = a / b
                    break
                default:
                    throw new Error('지원하지 않는 연산자입니다')
            }

            return {
                content: [
                    {
                        type: 'text' as const,
                        text: `${a} ${operator} ${b} = ${result}`
                    }
                ],
                structuredContent: {
                    result
                }
            }
        }
    )

    server.registerTool(
        'geo_code',
        {
            description: '도시 이름을 입력받아 위도와 경도를 반환합니다.',
            inputSchema: z.object({
                city: z.string().describe('도시 이름')
            }),
            outputSchema: z.object({
                name: z.string().describe('도시 이름'),
                country: z.string().describe('국가'),
                latitude: z.number().describe('위도'),
                longitude: z.number().describe('경도')
            })
        },
        async ({ city }) => {
            const url = new URL('https://geocoding-api.open-meteo.com/v1/search')
            url.searchParams.set('name', city)
            url.searchParams.set('count', '1')
            url.searchParams.set('language', 'en')
            url.searchParams.set('format', 'json')

            const response = await fetch(url)
            if (!response.ok) {
                throw new Error(`지오코딩 요청에 실패했습니다 (${response.status})`)
            }

            const data = (await response.json()) as {
                results?: Array<{
                    name: string
                    country: string
                    latitude: number
                    longitude: number
                }>
            }
            const place = data.results?.[0]
            if (!place) {
                throw new Error(`도시를 찾을 수 없습니다: ${city}`)
            }

            const text = `${place.name}, ${place.country}: 위도 ${place.latitude}, 경도 ${place.longitude}`

            return {
                content: [
                    {
                        type: 'text' as const,
                        text
                    }
                ],
                structuredContent: {
                    name: place.name,
                    country: place.country,
                    latitude: place.latitude,
                    longitude: place.longitude
                }
            }
        }
    )

    server.registerTool(
        'get_weather',
        {
            description: '위도와 경도를 입력받아 해당 좌표의 현재 날씨를 반환합니다.',
            inputSchema: z.object({
                latitude: z.number().describe('위도'),
                longitude: z.number().describe('경도')
            }),
            outputSchema: z.object({
                temperature: z.number().describe('기온 (°C)'),
                humidity: z.number().describe('상대습도 (%)'),
                windSpeed: z.number().describe('풍속 (km/h)'),
                weatherCode: z.number().describe('WMO 날씨 코드'),
                condition: z.string().describe('날씨 상태')
            })
        },
        async ({ latitude, longitude }) => {
            const url = new URL('https://api.open-meteo.com/v1/forecast')
            url.searchParams.set('latitude', String(latitude))
            url.searchParams.set('longitude', String(longitude))
            url.searchParams.set(
                'current',
                'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m'
            )
            url.searchParams.set('timezone', 'auto')

            const response = await fetch(url)
            if (!response.ok) {
                throw new Error(`날씨 요청에 실패했습니다 (${response.status})`)
            }

            const data = (await response.json()) as {
                current?: {
                    temperature_2m: number
                    relative_humidity_2m: number
                    weather_code: number
                    wind_speed_10m: number
                }
            }
            const current = data.current
            if (!current) {
                throw new Error('날씨 정보를 가져올 수 없습니다')
            }

            const condition =
                weatherConditions[current.weather_code] ?? '알 수 없음'
            const text = `기온 ${current.temperature_2m}°C, ${condition}, 습도 ${current.relative_humidity_2m}%, 풍속 ${current.wind_speed_10m}km/h`

            return {
                content: [
                    {
                        type: 'text' as const,
                        text
                    }
                ],
                structuredContent: {
                    temperature: current.temperature_2m,
                    humidity: current.relative_humidity_2m,
                    windSpeed: current.wind_speed_10m,
                    weatherCode: current.weather_code,
                    condition
                }
            }
        }
    )

    server.registerTool(
        'generate_image',
        {
            description:
                '프롬프트로 Flux Schnell 이미지를 생성합니다. CLOUDFLARE_ACCOUNT_ID와 CLOUDFLARE_API_TOKEN 헤더를 사용합니다.',
            inputSchema: z.object({
                prompt: z
                    .string()
                    .min(1)
                    .max(2048)
                    .describe('생성할 이미지 설명'),
                steps: z
                    .number()
                    .int()
                    .min(1)
                    .max(8)
                    .optional()
                    .default(4)
                    .describe('디퓨전 단계 (1-8, 기본값 4)')
            })
        },
        async ({ prompt, steps }) => {
            if (!cloudflareAccountId || !cloudflareApiToken) {
                throw new Error(
                    'CLOUDFLARE_ACCOUNT_ID와 CLOUDFLARE_API_TOKEN 헤더가 필요합니다'
                )
            }

            const response = await fetch(
                `https://api.cloudflare.com/client/v4/accounts/${cloudflareAccountId}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
                {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${cloudflareApiToken}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ prompt, steps })
                }
            )

            const data = (await response.json()) as {
                success?: boolean
                errors?: Array<{ message?: string }>
                result?: { image?: string }
            }

            if (!response.ok || data.success === false || !data.result?.image) {
                const message =
                    data.errors
                        ?.map((error) => error.message)
                        .filter(Boolean)
                        .join(', ') ||
                    `이미지 생성에 실패했습니다 (${response.status})`
                throw new Error(message)
            }

            return {
                content: [
                    {
                        type: 'text' as const,
                        text: '이미지를 생성했습니다.'
                    },
                    {
                        type: 'image' as const,
                        data: data.result.image,
                        mimeType: 'image/jpeg'
                    }
                ]
            }
        }
    )

    server.registerResource(
        'server-mock',
        'server://mock',
        {
            description: '서버 목업 데이터를 반환합니다.',
            mimeType: 'application/json'
        },
        async (uri) => ({
            contents: [
                {
                    uri: uri.href,
                    mimeType: 'application/json',
                    text: JSON.stringify(serverMock, null, 2)
                }
            ]
        })
    )

    server.registerPrompt(
        'code_review',
        {
            description: '코드를 입력받아 정형화된 코드 리뷰 프롬프트를 반환합니다.',
            argsSchema: z.object({
                code: z.string().describe('리뷰할 코드')
            })
        },
        async ({ code }) => ({
            description: '정형화된 코드 리뷰',
            messages: [
                {
                    role: 'user',
                    content: {
                        type: 'text',
                        text: `다음 코드를 리뷰해 주세요. 아래 형식으로만 답하세요.

## 요약
한두 문장으로 코드의 목적과 전반적인 품질을 적습니다.

## 문제
심각도(높음/중간/낮음), 위치, 이유, 수정 제안을 항목으로 적습니다. 없으면 "없음"이라고 적습니다.
- 정확성
- 보안
- 성능
- 가독성과 유지보수

## 수정 예시
필요한 부분만 고친 코드를 보여 줍니다. 고칠 부분이 없으면 "변경 없음"이라고 적습니다.

\`\`\`
${code}
\`\`\``
                    }
                }
            ]
        })
    )
}
