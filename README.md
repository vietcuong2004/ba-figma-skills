# BA Figma MCP

BA Figma MCP là bộ skill giúp trợ lý AI vẽ màn hình, tạo prototype và dựng sơ đồ phân tích nghiệp vụ dưới dạng layer chỉnh sửa được trong Figma. Khi làm việc trên **Figma Web**, trợ lý dùng Figma MCP chính thức và xác định file đích từ liên kết bạn gửi. Với **Figma Desktop**, bạn có thể dùng plugin BA Figma MCP và bridge chạy cục bộ.

Phiên bản BA Figma hiện tại do **Vuong Viet Cuong** đóng góp và duy trì.

## Bắt đầu với Figma Web

Chạy `npm ci` từ thư mục gốc của repo để cài thư viện và build công cụ tính bố cục sơ đồ. Sau đó chạy lệnh tương ứng với ứng dụng bạn dùng.

```sh
npm ci
```

| Ứng dụng | Lệnh cài bộ skill BA Figma | Thư mục mặc định |
| --- | --- | --- |
| Codex | `node scripts/install-figma-web-skills.mjs` | `~/.codex/skills` |
| Claude Code | `node scripts/install-figma-web-skills.mjs --client claude` | `~/.claude/skills` |
| Google Antigravity | `node scripts/install-figma-web-skills.mjs --client antigravity` | `~/.gemini/config/skills` |

Tiếp theo, cài tích hợp **Figma chính thức** và cấp quyền OAuth trong từng ứng dụng. Trong Codex, mở **Plugins** và chọn Figma. Với Claude Code, chạy `claude plugin install figma@claude-plugins-official`, rồi mở `/plugin` để đăng nhập. Trong Antigravity, tìm **Figma** ở **Marketplace** và chọn **Authenticate** cho máy chủ Figma sau khi cài. [Hướng dẫn cho từng ứng dụng](docs/INSTALL.md#figma-web-chrome)

Mở file Figma trong Chrome, sao chép URL hoặc dùng **Copy link to selection** để chỉ rõ frame cần chỉnh. Sau đó gửi link cho trợ lý cùng tên skill và kết quả mong muốn.

Việc tạo hoặc chỉnh sửa layer qua `use_figma` yêu cầu gói Figma có hỗ trợ tính năng này và quyền chỉnh sửa file đích. [Hướng dẫn cài đặt](docs/INSTALL.md#figma-web-chrome) · [Điều kiện ghi lên canvas của Figma](https://developers.figma.com/docs/figma-mcp-server/write-to-canvas/)

## Danh sách skill và prompt mẫu

Trong Codex, gõ `$` rồi chọn tên skill. Trong Claude Code và Antigravity, dùng cú pháp `/ba-figma-…`, ví dụ `/ba-figma-prototype`. Khi sao chép prompt ở cột cuối, đổi `$` thành `/` nếu dùng hai ứng dụng này và thay `<link Figma>` bằng liên kết file đích. Đính kèm đặc tả, wireframe hoặc sơ đồ nếu đã có.

| Tên skill | Dùng để làm gì | Prompt mẫu |
| --- | --- | --- |
| [`ba-figma-prototype`](.claude/skills/ba-figma-prototype/SKILL.md) | Vẽ hoặc chỉnh sửa màn hình Figma, tạo mockup và nối các nút với màn hình đích để làm prototype có thể bấm thử. Skill ưu tiên tái sử dụng component, kiểu chữ và biến từ hệ thống thiết kế trong file. | `$ba-figma-prototype Trong <link Figma>, vẽ màn hình Hello World có ô Họ và tên, ô Tuổi và nút Gửi lời chào. Dùng layer chỉnh sửa được và đặt frame mới cạnh các thiết kế hiện có.` |
| [`ba-figma-userflow`](.claude/skills/ba-figma-userflow/SKILL.md) | Mô tả **người dùng nhìn thấy màn hình nào tiếp theo**. Skill nối màn hình, điểm quyết định, nhánh lỗi và đường quay lại để phát hiện các bước còn thiếu hoặc màn hình không thể đi tới. | `$ba-figma-userflow Trong <link Figma>, vẽ hành trình đặt vé từ chọn suất chiếu đến xác nhận đặt vé. Thể hiện cả trường hợp hết ghế, thanh toán lỗi và đường quay lại thử lại.` |
| [`ba-figma-activity`](.claude/skills/ba-figma-activity/SKILL.md) | Mô tả **ai làm gì trong một quy trình nghiệp vụ**. Skill dùng swimlane để chỉ rõ vai trò phụ trách từng bước, điểm bàn giao, nhánh điều kiện và công việc chạy song song. | `$ba-figma-activity Trong <link Figma>, vẽ quy trình duyệt hoàn tiền bằng swimlane ngang. Chia lane cho Khách hàng, Hỗ trợ và Kế toán. Ghi rõ ai tiếp nhận, ai duyệt và cách xử lý hồ sơ bị từ chối.` |
| [`ba-figma-sequence`](.claude/skills/ba-figma-sequence/SKILL.md) | Vẽ sơ đồ tuần tự để mô tả **các hệ thống gọi nhau theo thứ tự nào**. Skill thể hiện bên tham gia, yêu cầu, phản hồi, nhánh thay thế và vòng lặp, phù hợp để rà luồng tích hợp hoặc hợp đồng API. | `$ba-figma-sequence Trong <link Figma>, vẽ luồng thanh toán giữa Ứng dụng, Booking API và Cổng thanh toán theo đặc tả đính kèm. Tách nhánh thành công, thất bại và ghi rõ khi nào Ứng dụng nhận kết quả.` |
| [`ba-figma-state`](.claude/skills/ba-figma-state/SKILL.md) | Mô tả **vòng đời của một thực thể**. Skill xác định các trạng thái, sự kiện chuyển trạng thái và điều kiện đi kèm, giúp rà các trạng thái không thể đạt tới hoặc không có đường thoát. | `$ba-figma-state Trong <link Figma>, vẽ vòng đời của Đơn đặt vé với các trạng thái Chờ thanh toán, Đã thanh toán, Hết hạn và Đã hủy. Ghi sự kiện chuyển trạng thái và đánh dấu điều kiện còn thiếu trong đặc tả.` |
| [`ba-figma-erd`](.claude/skills/ba-figma-erd/SKILL.md) | Vẽ mô hình dữ liệu gồm thực thể, thuộc tính, khóa chính, khóa ngoại và bội số quan hệ. Skill giúp rà bảng thiếu khóa, liên kết thiếu trường tham chiếu và quan hệ nhiều-nhiều cần làm rõ. | `$ba-figma-erd Trong <link Figma>, vẽ ERD cho Khách hàng, Đơn đặt vé, Vé và Thanh toán từ schema đính kèm. Thể hiện PK, FK và bội số từng quan hệ. Đánh dấu những quan hệ mà schema chưa xác định.` |
| [`ba-figma-sitemap`](.claude/skills/ba-figma-sitemap/SKILL.md) | Vẽ cây cấu trúc thông tin để cho thấy **trang nào thuộc mục nào**. Skill phân biệt trang, mục nhóm và hộp thoại, đồng thời giúp phát hiện trang thiếu vị trí trong cây hoặc cây điều hướng quá sâu. | `$ba-figma-sitemap Trong <link Figma>, vẽ cây trang cho website đặt vé gồm Trang chủ, Lịch chiếu, Chi tiết phim, Đặt vé và Vé của tôi. Tách hộp thoại Chọn ghế khỏi các trang độc lập và ghi rõ mục cha của từng trang.` |

Xem [hướng dẫn cài skill](.claude/skills/README.md) để chọn thư mục cài theo từng workspace.

<a name="diagram-skills"></a>

## Kiểm tra mô hình và tính bố cục sơ đồ

Công cụ chạy cục bộ hỗ trợ **6 loại sơ đồ**. Để kiểm tra một sơ đồ mà chưa cần kết nối Figma, lưu đặc tả vào `diagram.json` với trường `type` theo định dạng đầu vào của `figma_diagram`.

```sh
node dist/server/index.js --docs activity cheat
node dist/server/index.js --plan-diagram diagram.json
```

Kết quả trả về gồm `warnings` chứa các phát hiện về mô hình, `stats` chứa số liệu tổng hợp và `layout` chứa tọa độ cùng kích thước các thành phần. Khi dùng Figma Web, skill lấy bố cục này để dựng các layer chỉnh sửa được qua Figma MCP.

## Dùng bridge với Figma Desktop

Build dự án rồi đăng ký `ba-figma` làm máy chủ MCP qua stdio. Gói npm và lệnh CLI có tên `ba-figma-mcp`. Trên macOS hoặc Linux, dùng `scripts/ba-figma-mcp.sh` hoặc `npm run install:mcp` để đăng ký vào các ứng dụng hỗ trợ. Trên Windows, đăng ký lệnh `node` với đối số là đường dẫn tuyệt đối đến `dist/server/index.js`.

1. Trong Figma Desktop, chọn **Plugins → Development → Import plugin from manifest** và mở [`plugin/manifest.json`](plugin/manifest.json).
2. Mở file thiết kế, chạy **BA Figma MCP** từ **Plugins → Development** và giữ panel của plugin mở.
3. Gọi `figma_status` để xác nhận bridge đang kết nối đúng file.

Máy chủ lắng nghe trên địa chỉ loopback ở cổng `38470` theo mặc định và có thể chuyển sang các cổng dự phòng đến `38479`. Bridge hỗ trợ nhiều phiên trợ lý, kiểm tra bố cục, cập nhật đường nối khi kéo nút và chỉnh mô hình sơ đồ đã lưu. [Cài đặt Desktop](docs/SETUP.md) · [Tham chiếu cấu hình](docs/INSTALL.md) · [Dùng nhiều phiên trợ lý](docs/MULTI-AGENT.md)

Khi nâng cấp bản Desktop đã cài, cập nhật mục MCP sang `ba-figma`, trỏ đến launcher mới hoặc máy chủ đã build, rồi mở lại plugin. Định danh plugin và khóa dữ liệu hiện có giúp các sơ đồ đã lưu tiếp tục đọc và chỉnh sửa được.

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
    Agent["Ứng dụng trợ lý AI"] -->|OAuth| Remote["Figma MCP chính thức"]
    Remote --> Web["File thiết kế Figma"]
    Planner["Công cụ tính bố cục cục bộ"] -->|Kết quả kiểm tra và bố cục| Agent
    Agent -->|MCP qua stdio| Bridge["Bridge BA Figma cục bộ"]
    Bridge -->|WebSocket qua loopback| Plugin["Plugin Figma Desktop"]
```

Xem [tài liệu kiến trúc](ARCHITECTURE.md) để biết cách bridge kết nối, định tuyến yêu cầu và xác thực dữ liệu đầu vào.

## Phát triển và kiểm thử

```sh
npm ci
npm run verify
```

`npm run verify` kiểm tra kiểu TypeScript và chạy bộ kiểm thử.

