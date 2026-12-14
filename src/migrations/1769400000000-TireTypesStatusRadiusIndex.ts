import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Индекс под метод списка услуг с пагинацией:
 *   WHERE status = 'published' AND radius BETWEEN :min AND :max ORDER BY id OFFSET … LIMIT …
 * Составной ключ (status, radius, id) позволяет выполнять и COUNT(*), и выборку id страницы
 * через Index Only Scan, не читая строки таблицы.
 */
export class TireTypesStatusRadiusIndex1769400000000 implements MigrationInterface {
	name = 'TireTypesStatusRadiusIndex1769400000000'

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_tire_types_status_radius_id ON tire_types (status, radius, id)`)
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`DROP INDEX IF EXISTS idx_tire_types_status_radius_id`)
	}
}
