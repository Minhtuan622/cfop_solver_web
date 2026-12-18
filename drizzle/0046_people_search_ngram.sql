-- Tìm người và nhóm theo chữ nằm giữa tên bằng index FULLTEXT ngram của MySQL (miễn phí, không cần máy tìm kiếm riêng).
-- Tắt stopword trước khi tạo index: parser ngram bỏ mọi cụm chữ có chứa stopword tiếng Anh (như "a", "i"),
-- nên để mặc định thì nhiều tên tiếng Việt sẽ không tìm ra. Cài đặt này gắn vào index lúc tạo.
SET SESSION innodb_ft_enable_stopword = OFF;--> statement-breakpoint
CREATE FULLTEXT INDEX `cfop_accounts_display_name_ft` ON `cfop_accounts` (`displayName`) WITH PARSER ngram;--> statement-breakpoint
CREATE FULLTEXT INDEX `cfop_groups_name_ft` ON `cfop_groups` (`name`) WITH PARSER ngram;--> statement-breakpoint
SET SESSION innodb_ft_enable_stopword = ON;
