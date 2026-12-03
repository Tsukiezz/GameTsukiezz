# Quản trị Tsuventure

Trang quản trị hiện tại ở **https://tsuventure-admin.vercel.app**.

## Mở máy chủ

Chạy **admin/Start-Admin.cmd** trên máy có SQL Server. Giữ máy và kết nối Internet hoạt động trong thời gian chạy thử. Script mở API cục bộ, tạo đường hầm HTTPS và cập nhật đích API trên Vercel khi đường hầm đổi địa chỉ.

Lần thiết lập trên máy mới cần Python 3.13, SQL Server, ODBC Driver 17, Node.js và quyền truy cập dự án Vercel.

~~~powershell
python -m pip install -r admin/server/requirements.txt
python admin/server/setup.py
npx.cmd vercel login
python admin/run_admin.py
~~~

SQL Server mặc định là localhost, xác thực Windows, cơ sở dữ liệu riêng **TsuventureAccounts**. Tài khoản quản trị ban đầu được tạo ngẫu nhiên và lưu trong **.runtime/accounts/admin-credentials.txt** trên máy chủ. File này được Git bỏ qua. Mật khẩu trong SQL Server được băm scrypt có salt.

Để dùng SQL Server khác, đặt biến môi trường **TSU_SQL_CONNECTION** cho tiến trình API. Tham khảo [chuỗi kết nối SQL Server](https://learn.microsoft.com/en-us/sql/connect/odbc/dsn-connection-string-attribute).

## Cấu trúc

| Đường dẫn | Chức năng |
|---|---|
| server/ | API Python, đăng nhập, phân quyền, bản lưu và SQL |
| web/ | Giao diện quản trị và cấu hình Vercel |
| Start-Admin.cmd | Khởi động dịch vụ chạy thử trên Windows |
| ../downloads/ | Bản EXE dành cho người chơi |

Quản trị có thể tạo tài khoản người chơi, tìm kiếm, khóa/mở khóa, đặt lại mật khẩu, xem và tải bản lưu. Khóa tài khoản hoặc đổi mật khẩu thu hồi các phiên đăng nhập của tài khoản đó.

Mỗi người chơi đăng nhập bằng tài khoản và mật khẩu, có bản lưu riêng trong SQL Server. API chỉ cho người chơi truy cập bản lưu của chính mình. Bản lưu có số phiên bản để hai phiên chơi đồng thời không ghi đè dữ liệu của nhau.

## Triển khai chạy thử

Vercel lưu giao diện web và chuyển yêu cầu API qua Cloudflare Tunnel về máy hiện tại. Đường hầm chạy thử đổi địa chỉ khi khởi động lại. **run_admin.py** cập nhật địa chỉ đó cho Vercel. Đây là cấu hình chạy thử đã được chủ dự án chấp thuận. Vận hành lâu dài cần máy chủ API thường trực hoặc đường hầm cố định.

Cơ sở dữ liệu, mật khẩu quản trị, bản lưu và thông tin đăng nhập triển khai nằm ngoài mã nguồn công khai.

## Kiểm thử

~~~powershell
python tools/tests/verify_accounts.py
~~~

Bài kiểm thử dùng tài khoản thử riêng, kiểm tra đăng nhập, phân quyền, khóa tài khoản, đổi mật khẩu, tách biệt bản lưu và ghi đồng thời. Tài khoản thử được xóa sau khi hoàn tất.
