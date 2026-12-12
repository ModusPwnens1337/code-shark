import { CodeSharkRequestSchema } from '@/src/endpoints/codeShark.request'
import { createCodeSharkSiteService } from '@/src/features/site/site.factory'
import { SiteResponse } from '@/src/features/site/site.types'

export async function handler(input: unknown): Promise<SiteResponse> {
    const request = CodeSharkRequestSchema.parse(input)
    return createCodeSharkSiteService().respond({
        method: request.method,
        path: request.path,
        rebuildIndex: request.query.rebuild !== undefined,
        sourcePath: request.query.path ?? null,
    })
}
