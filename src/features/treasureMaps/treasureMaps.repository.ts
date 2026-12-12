export interface TreasureMapsRepository {
    readMap(name: string): Promise<string | null>
    readReview(name: string): Promise<string | null>
}
