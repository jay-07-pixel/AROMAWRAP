-- AlterTable
ALTER TABLE `Order` ADD COLUMN `packedImageUrl` VARCHAR(191) NULL,
    ADD COLUMN `carrier` ENUM('INDIA_POST', 'OTHER') NULL,
    ADD COLUMN `carrierName` VARCHAR(80) NULL,
    ADD COLUMN `trackingId` VARCHAR(64) NULL,
    ADD COLUMN `trackingUrl` VARCHAR(500) NULL,
    ADD COLUMN `shippedAt` DATETIME(3) NULL;
