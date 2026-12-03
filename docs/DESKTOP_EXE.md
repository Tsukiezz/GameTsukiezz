# Tsuventure trên Windows

Tải và mở **downloads/Tsuventure.exe**, đăng ký hoặc đăng nhập bằng tài khoản và mật khẩu. Game chạy trong cửa sổ riêng bằng Microsoft WebView2. F11 bật toàn màn hình.

## Yêu cầu

Windows 10/11, .NET Framework 4.6.2 trở lên, Microsoft WebView2 Runtime và Internet để đăng nhập, đồng bộ tiến trình. Tài nguyên game được nhúng trong EXE. Người chơi không cần Python, Blender hoặc SQL Server.

## Tiến trình theo tài khoản

Máy chủ SQL Server lưu riêng tiến trình của từng người chơi. Game kiểm tra phiên đăng nhập trước khi khởi tạo thế giới. Đổi tài khoản sẽ nạp tiến trình của tài khoản mới.

Bản dự phòng trên máy được ghi tại **%LOCALAPPDATA%\Tsuventure\Saves\Accounts\<id>.json**. Bản lưu cũ vẫn được giữ. Khi tài khoản chưa có tiến trình, nút **Nhập tiến trình cũ** cho phép người dùng tự chuyển bản lưu cũ vào tài khoản.

Thanh menu **Bản lưu** có **Xuất bản lưu** và **Nhập bản lưu** sau khi đăng nhập. Nhập bản lưu sẽ đồng bộ lên tài khoản trước khi tải lại.

Nếu mở hai phiên cùng tài khoản và dữ liệu đã thay đổi, game báo xung đột và yêu cầu mở lại. Khi mất mạng, bản dự phòng trên máy vẫn được giữ và giao diện báo chưa đồng bộ.

## Máy chủ chạy thử

Trang quản trị ở **https://tsuventure-admin.vercel.app**. API và SQL Server đang chạy trên máy chủ của chủ game. Máy chủ và đường hầm HTTPS phải hoạt động để người chơi đăng nhập. Xem [hướng dẫn quản trị](../admin/README.md).

## Cập nhật

Tải EXE mới trong [bản phát hành mới nhất](https://github.com/Tsukiezz/GameTsukiezz/releases/latest). Tiến trình SQL Server gắn với tài khoản.

## Dựng và kiểm thử

~~~powershell
python tools/refresh_web_assets.py
python tools/desktop/build_exe.py
python tools/desktop/verify_exe.py
~~~

EXE được tạo trong **downloads/**. Kiểm thử native dùng hồ sơ riêng trong **.runtime/**. Đăng nhập kiểm thử nhận file tài khoản riêng qua biến **NATIVE_ACCOUNT_CREDENTIAL_FILE**, không dùng thông tin quản trị trong mã nguồn.

Cổng debug chỉ mở khi truyền **--test-debug-port**. Log lỗi tài khoản trên máy người chơi ở **%LOCALAPPDATA%\Tsuventure\accounts.log**.
