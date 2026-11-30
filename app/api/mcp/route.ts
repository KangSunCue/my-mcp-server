import { createMcpHandler } from 'mcp-handler'
import { registerServer } from '../../../src/server'

export const maxDuration = 60

function headerOrEnv(req: Request, name: string) {
    const header = req.headers.get(name)
    if (header && !header.includes('${')) {
        return header
    }
    return process.env[name] ?? null
}

const handler = (req: Request) =>
    createMcpHandler(
        (server) => {
            registerServer(
                server,
                headerOrEnv(req, 'CLOUDFLARE_ACCOUNT_ID'),
                headerOrEnv(req, 'CLOUDFLARE_API_TOKEN')
            )
        },
        {
            serverInfo: {
                name: 'YOUR_SERVER_NAME',
                version: '1.0.0'
            }
        }
    )(req)

export { handler as GET, handler as POST }
