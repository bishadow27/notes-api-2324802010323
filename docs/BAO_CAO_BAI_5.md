# Bài 5 – Triển khai qua các mô hình dịch vụ

Sinh viên: Nguyễn Duy Phúc — MSSV: 2324802010323.

## Trạng thái thực hiện

Bản đang thực hiện, chưa phải báo cáo nghiệm thu. Chưa có URL Vercel và số liệu đo cloud; không dùng số liệu Bài 4 thay thế số liệu Bài 5.

Ứng dụng kế thừa Bài 4. `api/index.js` dùng lại Express app và lưu promise kết nối ở phạm vi module; lỗi kết nối đặt lại promise để lần sau thử lại. `vercel.json` đặt Singapore (`sin1`). Không đưa `.env` lên GitHub hoặc Vercel; cấu hình bốn biến trong Dashboard Vercel. Các Codespaces Secrets không tự chuyển sang Vercel.

## Kiểm thử và minh chứng cần hoàn tất

- CI đỏ do cố ý đổi assert, sau đó CI xanh khi sửa lại: CHƯA CHẠY trên GitHub.
- Kiểm thử local ngày 03/12/2026: `npm test` PASS 9/9 (4 test Bài 4, 4 test đề Bài 5, 1 test wrapper serverless với dependency giả lập). `npm run check` PASS; `npm audit --omit=dev --audit-level=critical` báo 0 lỗ hổng. Test wrapper không chứng minh kết nối Atlas thật.
- Kiểm thử cloud: `API_URL=https://<URL-thực-tế> node scripts/deploy-smoke.js`. Tạo tài khoản và ghi chú thử; chỉ dọn dữ liệu thuộc lượt thử, giữ tệp minh chứng trong bucket Public.
- Đo sau khoảng 15 phút không có lưu lượng: `URL=https://<URL-thực-tế> bash scripts/measure-latency.sh`. Lưu cả 5 giá trị. Nghỉ 15 phút không bảo đảm instance đã bị thu hồi; chỉ gọi là cold start được xác nhận khi có log tương ứng.

## Ma trận trách nhiệm

| Lớp | Azure VM (IaaS) | Vercel (PaaS/FaaS) | Atlas (DBaaS) | GitHub web (SaaS) |
|---|---|---|---|---|
| Phần cứng, mạng vật lý | NCC | NCC | NCC | NCC |
| Ảo hóa | NCC | NCC | NCC | NCC |
| Hệ điều hành, vá lỗi | Nhóm | NCC | NCC | NCC |
| Runtime của dịch vụ | Nhóm | NCC | NCC | NCC |
| Mã ứng dụng của dịch vụ | Nhóm | Nhóm | NCC | NCC |
| Dữ liệu và phân quyền tài khoản | Nhóm | Nhóm | Nhóm | Nhóm |
| Co giãn hạ tầng khi tải tăng | Nhóm | NCC | NCC | NCC |

Phạm vi cột Atlas là phần mềm database được quản lý; mã API sử dụng Atlas vẫn do nhóm chịu trách nhiệm. GitHub web là phần mềm SaaS của NCC, còn nội dung repository, workflow và quyền truy cập do nhóm quản lý. Vercel quản lý runtime nhưng nhóm chọn phiên bản Node được hỗ trợ, nâng dependency và kiểm tra tính tương thích. Co giãn Atlas phụ thuộc tier và cấu hình; gói Free có giới hạn, không coi là tự mở rộng vô hạn. Azure là mô hình đối chiếu, CHƯA thực hành VM.

## Bảng số liệu thực tế

| Tiêu chí | Vercel | Azure VM |
|---|---|---|
| Số bước thao tác đến khi chạy được | Chưa triển khai | Không thực hiện (tùy chọn) |
| Lần gọi 1 / trung bình lần 2–5 (giây) | Chưa đo | Không đo |
| Ai cập nhật Node.js khi có bản vá | NCC vá runtime được quản lý; nhóm quản lý version và kiểm tra app | Nhóm cập nhật runtime/container |
| Chi phí trong tháng | Chưa xác minh usage/billing; mục tiêu gói Hobby miễn phí | Không tạo tài nguyên |

## Câu hỏi phản biện

1. Với cửa hàng nhỏ, ít truy cập và có hai khung giờ cao điểm, đề xuất PaaS/FaaS để giảm công quản trị VM và tận dụng co giãn. Phải cân nhắc độ trễ sau khi nghỉ; chỉ kết luận đáp ứng trải nghiệm sau khi điền số liệu thực tế. Nếu lần gọi đầu quá chậm so với yêu cầu kinh doanh, cân nhắc dịch vụ có instance luôn hoạt động và chi phí tương ứng. Không giả định gói miễn phí phù hợp mọi hoạt động thương mại; cần xem điều kiện của nhà cung cấp trước khi áp dụng ngoài bài học.

2. `ready` bên ngoài handler cho các request trong cùng instance chờ chung một kết nối/pool đang mở. Nếu khai báo bên trong, mỗi request có thể kích hoạt khởi tạo mới, gây tăng chi phí kết nối và nguy cơ vượt quota Atlas. Mongoose cũng có cơ chế tái sử dụng connection; không đồng nhất một HTTP request với đúng một TCP connection vì mỗi pool có thể có nhiều socket. Nhiều serverless instance vẫn có nhiều pool, nên cache module không bảo đảm toàn hệ thống chỉ có một kết nối.

3. Ranh giới phụ thuộc chức năng đang dùng. Giao diện GitHub quản lý repository là SaaS; Actions cung cấp môi trường chạy tác vụ do nhóm định nghĩa; Codespaces cung cấp môi trường phát triển được quản lý. Một nhà cung cấp có thể cung cấp nhiều lớp dịch vụ; cần xét phần nhóm tự cấu hình, cập nhật và vận hành, thay vì gắn một nhãn duy nhất cho toàn bộ GitHub.

## Liên kết nộp

- Repository: https://github.com/bishadow27/notes-api-2324802010323
- URL Vercel: CHƯA CÓ.
- CI đỏ / xanh: CHƯA CÓ.
- Tài liệu triển khai: https://vercel.com/docs/functions/runtimes/node-js


