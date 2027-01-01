-- Add an optional mobile number for officers
USE URBAN_EYE;

SET @col_exists = (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'OFFICER'
      AND COLUMN_NAME = 'MOBILE_NUMBER'
);

SET @sql_mobile = IF(
    @col_exists = 0,
    "ALTER TABLE OFFICER ADD COLUMN MOBILE_NUMBER VARCHAR(20) NULL AFTER EMAIL",
    "SELECT 'MOBILE_NUMBER already exists' AS info"
);

PREPARE stmt_mobile FROM @sql_mobile;
EXECUTE stmt_mobile;
DEALLOCATE PREPARE stmt_mobile;