-- Avatar tài khoản chỉ lấy từ WCA: xoá ảnh đã tải lên trước đây, ảnh WCA được đồng bộ lại khi liên kết hoặc khi tải hồ sơ WCA.
UPDATE `cfop_accounts` SET `avatarUrl` = '';
