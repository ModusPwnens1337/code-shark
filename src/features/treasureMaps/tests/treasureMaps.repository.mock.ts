import { TreasureMapsRepository } from '@/src/features/treasureMaps/treasureMaps.repository'

export class MockTreasureMapsRepository implements TreasureMapsRepository {
    constructor(
        private readonly maps: Record<string, string> = {},
        private readonly reviews: Record<string, string> = {},
    ) {}

    async readMap(name: string): Promise<string | null> {
        return this.maps[name] ?? null
    }

    async readReview(name: string): Promise<string | null> {
        return this.reviews[name] ?? null
    }
}
