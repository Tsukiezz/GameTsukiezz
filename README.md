# Tsuventure

Game phiêu lưu 3D trên Mặt Trăng với tàu hai chiều, hang mỏ, chế tạo trang bị và đấu trường. Dự án dùng Three.js, mô hình Blender và ứng dụng Windows.

## Tải game

**[Tải Tsuventure.exe cho Windows](https://github.com/Tsukiezz/GameTsukiezz/releases/latest/download/Tsuventure.exe)**

Hoặc mở [downloads/Tsuventure.exe](downloads/Tsuventure.exe) và chọn **Download raw file** trên GitHub.

1. Mở **Tsuventure.exe**.
2. Đăng ký tài khoản hoặc đăng nhập bằng tài khoản và mật khẩu.
3. Nhấn **Chơi**. Tiến trình được đồng bộ riêng theo tài khoản trong SQL Server.
4. **F11** bật toàn màn hình. **WASD** di chuyển, **E** tương tác, **I** mở Balo, **M** mở bản đồ, **1–7** dùng ô nhanh. Cuộn chuột đổi góc nhìn.

Game cần Internet để đăng nhập và đồng bộ. Hình ảnh, mô hình và âm thanh nằm trong EXE. Máy người chơi cần Windows 10/11, .NET Framework 4.6.2 trở lên và Microsoft WebView2 Runtime.

## Trang quản trị

**[Mở trang quản trị Tsuventure](https://tsuventure-admin.vercel.app)**

Quản trị viên có thể quản lý tài khoản người chơi, khóa/mở khóa, đặt lại mật khẩu, xem và tải bản lưu. Mỗi người chơi chỉ truy cập được tiến trình của chính mình.

**Máy chủ hiện là bản chạy thử trên máy của chủ game. Máy này và kết nối HTTPS cần hoạt động để đăng nhập và đồng bộ.** Vercel phục vụ giao diện, API kết nối SQL Server trên máy chủ thông qua đường hầm HTTPS.

[Hướng dẫn mở máy chủ và quản trị](admin/README.md). Thông tin đăng nhập quản trị được lưu riêng trên máy chủ, ngoài GitHub.

## Cấu trúc dự án

| Thư mục | Nội dung |
|---|---|
| [downloads/](downloads/) | File EXE người chơi tải về |
| [admin/](admin/) | Trang quản trị, API tài khoản và mã SQL Server |
| [demo/](demo/) | Mã game, hình ảnh và âm thanh |
| [Assets/Art/Blender/](Assets/Art/Blender/) | Nguồn mô hình Blender |
| [tools/](tools/) | Công cụ dựng game và kiểm thử |
| [docs/](docs/) | Hướng dẫn và dữ liệu bản dựng |

## Các hệ thống trong game

- Thế giới khoảng **9.504 × 9.504 m**, có biển, sa mạc, vùng băng, làng núi, lâu đài và cung điện băng.
- Đường sắt hai chiều với **6 đoàn chính**, các đoàn dự bị và **87 ga mỗi chiều**.
- Mạng mỏ có **23 cửa vào**, **225 nút hang nối liền**. Cầm Cuốc Sắt rồi nhấn E cạnh mạch khoáng để đào quặng thô. Rương mỏ chứa vật phẩm tiếp tế.
- Khai khoáng → nung → chế tạo, bảy ô dùng nhanh, phương tiện, trang bị có độ bền và bàn sửa chữa.
- Đấu trường năm cấp, các quái vùng và hiện tượng thời tiết. Quái hồi sinh sau một giờ. Phần thưởng hạ quái chỉ trao ở lần đầu.
- Năm skin cùng chỉ số, các bộ giáp hiển thị trên người, góc nhìn thứ nhất và thư viện sinh vật.

[Cách chơi chi tiết](docs/GAMEPLAY.md) · [Ứng dụng Windows](docs/DESKTOP_EXE.md) · [Hang mỏ](docs/DEEP_CAVES.md)

## Dựng và kiểm thử

Máy phát triển cần Python, Node.js và compiler .NET Framework của Windows. Phần tài khoản cần SQL Server và ODBC Driver 17.

~~~powershell
python -m pip install -r admin/server/requirements.txt
python admin/server/setup.py
python admin/server/run.py
~~~

Mở một terminal khác để dựng game:

~~~powershell
python tools/refresh_web_assets.py
python tools/desktop/build_exe.py
python tools/desktop/verify_exe.py
python tools/tests/verify_accounts.py
~~~

Bản dựng xuất tại **downloads/Tsuventure.exe**. Tài nguyên đăng nhập riêng, cơ sở dữ liệu và kết quả kiểm thử không được đưa vào EXE hoặc GitHub.

Dữ liệu đường sắt dựng sẵn giúp tránh lặp lại việc tìm đường, kiểm tra cao độ và định vị ga. Lần đo trên cùng máy trong bản EXE: thời gian sẵn sàng chơi giảm từ **132 giây xuống khoảng 54–56 giây**; riêng bước tính đường sắt giảm từ **87,5 xuống 8,5 giây**. Tốc độ thực tế phụ thuộc máy và kết nối đăng nhập.

Khi nguồn game thay đổi, công cụ refresh tự bỏ cache cũ. Sau khi kiểm thử lại bản đồ bằng `tools/tests/account_startup.browser.js`, dùng `python tools/prepare_railway_cache.py <route-cache.js> --plan <railway-plan.json>` để cập nhật dữ liệu đã xác minh. Kết quả được nén và kiểm tra hash, giữ nguyên vị trí đường ray, ga và địa hình.

[Giấy phép](LICENSE) · [Đóng góp](CONTRIBUTING.md) · [Lịch sử thay đổi](CHANGELOG.md)
