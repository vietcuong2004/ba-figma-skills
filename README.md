# BA Figma MCP

BA Figma MCP là bộ skill giúp trợ lý AI vẽ màn hình, tạo prototype và dựng sơ đồ phân tích nghiệp vụ dưới dạng layer chỉnh sửa được trong Figma. Trên **Figma Web trong Chrome**, trợ lý sử dụng bridge cục bộ kết nối với tiện ích **FigBA** (*Figma for Business Analysts*) và Plugin API của file thiết kế đang mở.

Phiên bản BA Figma hiện tại do **Vuong Viet Cuong** đóng góp và duy trì.

## Bắt đầu với Figma Web

Chạy `npm ci` từ thư mục gốc của repo để cài thư viện và build máy chủ MCP, tiện ích Chrome và công cụ tính bố cục sơ đồ. Sau đó chạy lệnh tương ứng với ứng dụng bạn dùng.

```sh
npm ci
```

| Ứng dụng | Lệnh cài bộ skill BA Figma | Thư mục mặc định |
| --- | --- | --- |
| Codex | `node scripts/install-figma-web-skills.mjs` | `~/.codex/skills` |
| Claude Code | `node scripts/install-figma-web-skills.mjs --client claude` | `~/.claude/skills` |
| Google Antigravity | `node scripts/install-figma-web-skills.mjs --client antigravity` | `~/.gemini/config/skills` |

Đăng ký server cục bộ cho các agent bạn dùng bằng lệnh sau.

```sh
node scripts/install-mcp-global.mjs codex claude antigravity
```

1. Mở `chrome://extensions/`, bật **Chế độ dành cho nhà phát triển**, chọn **Tải tiện ích đã giải nén** và mở thư mục `dist/chrome-extension`. Sau khi build, thư mục `chrome-extension` cũng có thể nạp trực tiếp. Nếu báo thiếu `web-engine.js`, chạy `npm run build` rồi tải lại tiện ích.
2. Khởi động lại agent để nạp cấu hình MCP `ba-figma`. Mở file Figma Design trong Chrome bằng tài khoản có quyền chỉnh sửa.
3. Mở **FigBA** trên thanh tiện ích Chrome và bấm **Kết nối**. Biểu tượng trên thanh công cụ chuyển từ xám sang màu khi kết nối thành công. Nếu gặp lỗi, chọn **Sao chép thông tin lỗi** trong popup để gửi thông báo cho trợ lý kiểm tra.
4. Giữ tab Figma đã kết nối mở và sao chép URL từ thanh địa chỉ Chrome. Dán URL vào ô chat của Codex (kể cả tiện ích Codex trong VS Code), Antigravity hoặc Claude Code, rồi gửi cùng tên skill và yêu cầu. Agent dùng `figma_status` để xác minh file trước khi thao tác.

Nếu tiện ích báo thiếu Figma API nhưng `figma` có trong Console của tab thiết kế, chọn `top` trong **F12 → Console**, gõ `baFigmaRegister(figma)` rồi bấm **Kết nối** lại. Đăng ký này có hiệu lực trong phiên tab hiện tại.

Các lệnh vẽ của bridge đi qua `127.0.0.1:38470–38479`, vì vậy không sử dụng lượt gọi Figma MCP chính thức. Quyền chỉnh sửa file và giới hạn tính năng Figma vẫn áp dụng. Tiện ích cần được kiểm thử với Plugin API hiện có trong phiên bản Figma Web của bạn. [Hướng dẫn cài đặt](docs/INSTALL.md#figma-web-chrome)

## Danh sách skill và prompt mẫu

Trong Codex, gõ `$` rồi chọn tên skill. Trong Claude Code và Antigravity, dùng cú pháp `/ba-figma-…`, ví dụ `/ba-figma-prototype`. Khi sao chép prompt ở cột cuối, đổi `$` thành `/` nếu dùng hai ứng dụng này và thay `<link Figma>` bằng liên kết file đích. Đính kèm đặc tả, wireframe hoặc sơ đồ nếu đã có.

| Tên skill | Dùng để làm gì | Prompt mẫu |
| --- | --- | --- |
| [`ba-figma-prototype`](.agents/skills/ba-figma-prototype/SKILL.md) | Vẽ hoặc chỉnh sửa màn hình Figma, tạo mockup và nối các nút với màn hình đích để làm prototype có thể bấm thử. Skill ưu tiên tái sử dụng component, kiểu chữ và biến từ hệ thống thiết kế trong file. | `$ba-figma-prototype Trong <link Figma>, vẽ màn hình Hello World có ô Họ và tên, ô Tuổi và nút Gửi lời chào. Dùng layer chỉnh sửa được và đặt frame mới cạnh các thiết kế hiện có.` |
| [`ba-figma-userflow`](.agents/skills/ba-figma-userflow/SKILL.md) | Mô tả **người dùng nhìn thấy màn hình nào tiếp theo**. Skill nối màn hình, điểm quyết định, nhánh lỗi và đường quay lại để phát hiện các bước còn thiếu hoặc màn hình không thể đi tới. | `$ba-figma-userflow Trong <link Figma>, vẽ hành trình đặt vé từ chọn suất chiếu đến xác nhận đặt vé. Thể hiện cả trường hợp hết ghế, thanh toán lỗi và đường quay lại thử lại.` |
| [`ba-figma-activity`](.agents/skills/ba-figma-activity/SKILL.md) | Mô tả **ai làm gì trong một quy trình nghiệp vụ**. Skill dùng swimlane để chỉ rõ vai trò phụ trách từng bước, điểm bàn giao, nhánh điều kiện và công việc chạy song song. | `$ba-figma-activity Trong <link Figma>, vẽ quy trình duyệt hoàn tiền bằng swimlane ngang. Chia lane cho Khách hàng, Hỗ trợ và Kế toán. Ghi rõ ai tiếp nhận, ai duyệt và cách xử lý hồ sơ bị từ chối.` |
| [`ba-figma-sequence`](.agents/skills/ba-figma-sequence/SKILL.md) | Vẽ sơ đồ tuần tự để mô tả **các hệ thống gọi nhau theo thứ tự nào**. Skill thể hiện bên tham gia, yêu cầu, phản hồi, nhánh thay thế và vòng lặp, phù hợp để rà luồng tích hợp hoặc hợp đồng API. | `$ba-figma-sequence Trong <link Figma>, vẽ luồng thanh toán giữa Ứng dụng, Booking API và Cổng thanh toán theo đặc tả đính kèm. Tách nhánh thành công, thất bại và ghi rõ khi nào Ứng dụng nhận kết quả.` |
| [`ba-figma-state`](.agents/skills/ba-figma-state/SKILL.md) | Mô tả **vòng đời của một thực thể**. Skill xác định các trạng thái, sự kiện chuyển trạng thái và điều kiện đi kèm, giúp rà các trạng thái không thể đạt tới hoặc không có đường thoát. | `$ba-figma-state Trong <link Figma>, vẽ vòng đời của Đơn đặt vé với các trạng thái Chờ thanh toán, Đã thanh toán, Hết hạn và Đã hủy. Ghi sự kiện chuyển trạng thái và đánh dấu điều kiện còn thiếu trong đặc tả.` |
| [`ba-figma-erd`](.agents/skills/ba-figma-erd/SKILL.md) | Vẽ mô hình dữ liệu gồm thực thể, thuộc tính, khóa chính, khóa ngoại và bội số quan hệ. Skill giúp rà bảng thiếu khóa, liên kết thiếu trường tham chiếu và quan hệ nhiều-nhiều cần làm rõ. | `$ba-figma-erd Trong <link Figma>, vẽ ERD cho Khách hàng, Đơn đặt vé, Vé và Thanh toán từ schema đính kèm. Thể hiện PK, FK và bội số từng quan hệ. Đánh dấu những quan hệ mà schema chưa xác định.` |
| [`ba-figma-sitemap`](.agents/skills/ba-figma-sitemap/SKILL.md) | Vẽ cây cấu trúc thông tin để cho thấy **trang nào thuộc mục nào**. Skill phân biệt trang, mục nhóm và hộp thoại, đồng thời giúp phát hiện trang thiếu vị trí trong cây hoặc cây điều hướng quá sâu. | `$ba-figma-sitemap Trong <link Figma>, vẽ cây trang cho website đặt vé gồm Trang chủ, Lịch chiếu, Chi tiết phim, Đặt vé và Vé của tôi. Tách hộp thoại Chọn ghế khỏi các trang độc lập và ghi rõ mục cha của từng trang.` |

Xem [hướng dẫn cài skill](.agents/skills/README.md) để chọn thư mục cài theo từng workspace.

<a name="diagram-skills"></a>

## Kiểm tra mô hình và tính bố cục sơ đồ

Công cụ chạy cục bộ hỗ trợ **6 loại sơ đồ**. Để kiểm tra một sơ đồ mà chưa cần kết nối Figma, lưu đặc tả vào `diagram.json` với trường `type` theo định dạng đầu vào của `figma_diagram`.

```sh
node dist/server/index.js --docs activity cheat
node dist/server/index.js --plan-diagram diagram.json
```

Kết quả trả về gồm `warnings` chứa các phát hiện về mô hình, `stats` chứa số liệu tổng hợp và `layout` chứa tọa độ cùng kích thước các thành phần. Khi kết nối Chrome, `figma_diagram` dựng các layer chỉnh sửa được qua bridge.

## Kết nối bridge cục bộ

Máy chủ nhận lệnh MCP qua stdio, định tuyến đến tab Chrome đã kết nối và nhận kết quả qua WebSocket. Gói npm và lệnh CLI có tên `ba-figma-mcp`. Bridge hỗ trợ nhiều phiên agent và nhiều tab. [Tham chiếu cấu hình](docs/INSTALL.md) · [Dùng nhiều phiên trợ lý](docs/MULTI-AGENT.md)

### Công cụ của bridge cục bộ

| Công cụ | Công dụng |
| --- | --- |
| `figma_status` | Kiểm tra file đang kết nối, trạng thái bridge và các gợi ý xử lý sự cố. |
| `figma_read` | Đọc canvas, xem cấu trúc layer, xuất tài nguyên và chạy `layout_audit`. |
| `figma_write` | Chỉnh canvas qua proxy `figma.*` của bridge, có lưu trạng thái theo phiên. |
| `figma_rules` | Tóm tắt component, kiểu và biến hiện có trong file để tái sử dụng. |
| `figma_diagram` | Kiểm tra mô hình, tính bố cục, vẽ và cập nhật sơ đồ. |
| `figma_docs` | Đọc `rules`, `layout`, `api`, `tokens`, `icons`, `recipes`, `style`, `userflow`, `activity`, `erd`, `sequence`, `sitemap` và `state`. |

Xem [tham chiếu công cụ](docs/TOOLS.md) và [ví dụ thao tác](docs/RECIPES.md) để biết cách gọi cụ thể.

## Kiến trúc

```mermaid
flowchart LR
    Agent["Codex / Claude Code / Antigravity"] -->|MCP qua stdio| Bridge["Bridge BA Figma cục bộ"]
    Bridge -->|WebSocket qua loopback| Extension["FigBA trên Chrome"]
    Extension -->|Plugin API| Web["Tab Figma Design"]
```

Xem [tài liệu kiến trúc](ARCHITECTURE.md) để biết cách bridge kết nối, định tuyến yêu cầu và xác thực dữ liệu đầu vào.

## Phát triển và kiểm thử

```sh
npm ci
npm run verify
```

`npm run verify` kiểm tra kiểu TypeScript và chạy bộ kiểm thử.

