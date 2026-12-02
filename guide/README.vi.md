# Hướng dẫn FridayNight

Bộ kit lo phần việc lặp lại như lập plan, test và review, để làm việc với AI agent nhẹ nhàng như tối thứ sáu sau một tuần vất vả.

Cần Node.js 20 trở lên. Trong thư mục source đã giải nén, chạy `npm ci`. Sau đó cài vào dự án:

```sh
node bin/fridaynight.mjs install --target "/đường dẫn/dự án" --agents codex,claude --packs core,web
```

Không có `--packs` thì mặc định cài tất cả các nhóm (`core`, `web`, `backend-data`, `platform`, `documents`, `ai-media`, `motion`, `quality`, `orchestration`) cho cả hai nền tảng; truyền `--packs` để chỉ chọn một số nhóm (`core` luôn được cài). Bộ nền không cần API key; chỉ cấu hình dịch vụ ngoài khi dùng skill tương ứng. Chạy `doctor --target "..."` để xem dependency tùy chọn còn thiếu.

Trong Codex dùng `$fnkit-brainstorm`, `$fnkit-plan`, `$fnkit-implement`, `$fnkit-debug`, `$fnkit-fix`, `$fnkit-test`, `$fnkit-review`. Trong Claude gọi skill trực tiếp (`/fnkit-plan`, `/fnkit-debug`) hoặc dùng alias như `/cook`, `/plan:fast`, `/fix:ci`. `/plan` và `/debug` trần là lệnh có sẵn của Claude Code nên kit không cài alias trùng tên. Biến thể `fast`, `hard`, `auto` là tham số của workflow. `/cook` làm trực tiếp việc nhỏ (một file nguồn cùng test của nó, yêu cầu rõ, không đổi API công khai, định dạng dữ liệu, cấu hình hay dependency) và khi có `--fast`; việc khác chạy pipeline: làm rõ → scout/research → plan → implement → test/debug lặp → review → báo cáo chờ bạn duyệt. Host có subagent thì dùng các vai trò tương ứng, không có thì làm tuần tự. TDD chỉ dùng khi được chọn và đã cài `quality`.


Khi dùng `$fnkit-plan` hoặc `/fnkit-plan`, mặc định plan được lưu vào dự án đích:

```text
plans/YYYYMMDD-HHmm-ten-tinh-nang/
├── plan.md
├── phase-01-thiet-ke.md
├── phase-02-trien-khai.md
└── phase-03-kiem-chung.md
```

`plan.md` là tổng quan và liên kết đến các phase; mỗi phase có các bước, checkbox và tiêu chí kiểm chứng riêng. Số phase tùy độ phức tạp, không cố định ba phase. Khi có nội dung, `plan.md` ghi thêm Global Constraints (giá trị phải giữ nguyên văn) và Review Focus (loại lỗi test dễ bỏ sót); mỗi phase ghi Interfaces (dùng gì, tạo ra gì) và dòng `TDD: yes | no` (chỉ `yes` khi bạn chọn TDD). Plan nhiều phase có thêm bảng kiểm interface giữa các phase. `--fast` vẫn lưu file. Nếu chỉ muốn câu trả lời trong chat, yêu cầu rõ “chỉ trả lời inline, không tạo file”. Planner chỉ đọc sẽ bàn giao nội dung để agent chính ghi file.

Các alias giữ nhiệm vụ riêng:

| Claude | Codex | Nhiệm vụ |
| --- | --- | --- |
| `/brainstorm` | `$fnkit-brainstorm` | Hỏi lại, so sánh 2–3 phương án, phản biện rồi chốt; lưu `brainstorm.md` khi bạn đồng ý; không viết code hay phase |
| `/fnkit-plan` | `$fnkit-plan` | Lưu tổng quan và từng phase riêng |
| `/code` | `$fnkit-implement --from-plan` | Thực thi plan được cung cấp |
| `/cook` | `$fnkit-implement` | Triển khai tính năng được yêu cầu |
| `/bootstrap` | `$fnkit-implement --bootstrap` | Khởi tạo dự án mới trong phạm vi cho phép |
| `/fnkit-debug` | `$fnkit-debug` | Chẩn đoán và đề xuất, không tự sửa code |
| `/test` | `$fnkit-test` | Chạy kiểm tra và báo cáo, không tự sửa để làm test qua |
| `/journal` | `$fnkit-status --journal` | Ghi nhật ký kỹ thuật dựa trên công việc thực tế |
| `/watzup` | `$fnkit-status` | Xem trạng thái, branch, thay đổi và tiến độ |
| `/autopilot` | (chỉ Claude) | Chạy plan đã duyệt theo từng phase: Codex hoặc Claude implement, Claude test và fix, bạn duyệt, rồi commit |

Nhóm `orchestration` cài `/autopilot` cho Claude, không cài cho Codex. Với mỗi phase, Codex CLI (`codex exec`) hoặc Claude implement, Claude chạy `fnkit-test` và sửa tối đa 3 vòng (lỗi nhẹ thì Claude sửa, lỗi nặng thì Codex sửa tiếp trong cùng session), rồi agent `code-reviewer` (chỉ đọc) review thay đổi của phase: lỗi `critical`/`high` quay lại vòng sửa (chung giới hạn 3 vòng), lỗi nhỏ hơn được liệt kê để bạn quyết, sau đó dừng để bạn duyệt. Trước khi archive plan, reviewer đọc lại toàn bộ branch một lần; bản sửa từ lượt này chỉ được commit sau khi bạn đồng ý. Mỗi phase tốn thêm một lượt chạy opus. Phase được duyệt sẽ được commit trên branch `plan/<ngày-chủ-đề>`, tạo từ branch mặc định lúc bắt đầu phase 1. Autopilot không push và không tạo PR. Autopilot chỉ có một mode: bạn duyệt plan một lần, duyệt từng phase, và cả lượt chạy tiếp diễn trong cùng một phiên, không yêu cầu bạn chạy `/clear`. Phần việc của Claude ở mỗi phase (implement, test, fix, sửa theo góp ý khi bạn từ chối) chạy trong subagent mới, nên mỗi phase bắt đầu với context trống và phiên điều phối luôn gọn. Nếu bạn vẫn `/clear` hoặc mở phiên mới, `/autopilot [plan]` làm tiếp từ trạng thái trong `plan.md`. Nếu máy không có Codex, Codex chưa đăng nhập hoặc hết quota, Claude làm thay và báo lý do.

Khi triển khai theo plan, agent chính cập nhật checkbox và trạng thái phase sau khi đạt tiêu chí kiểm chứng; phần chưa xong vẫn để pending. Nếu uninstall chỉ gỡ được một phần vì file đã sửa, manifest giữ nhóm/nền tảng đã chọn để có thể khôi phục. Sửa xung đột rồi dùng `update`; không xóa manifest khi vẫn muốn quản lý các file đó.

Thêm `--dry-run` để xem file dự kiến thay đổi. Khi cài lại hoặc đổi nhóm, truyền đầy đủ danh sách nhóm mong muốn. Cấu hình dự án được merge theo phần quản lý; file đã sửa gây báo xung đột trước khi ghi. Manifest nằm ở `.fridaynight/manifest.json`. Giữ manifest để update/uninstall phân biệt file của bộ cài với file của bạn.

`update --check` xem diff từ source hiện tại và so sánh commit upstream qua GitHub; dùng `--offline` để chỉ kiểm tra source đã ghim. Các snapshot upstream được ghim commit trong `kit/upstreams.json`; nhập phiên bản mới cần xem diff và cập nhật checksum. `uninstall` chỉ xóa file quản lý chưa bị sửa; các chỉnh sửa còn lại được giữ và báo rõ. Không cần Git trong dự án đích.

Sau khi cài, mở lại host nếu cần để nhận skill và agent. Tin cậy dự án và xem xét hai hook trong giao diện host. Hook chỉ nhắc tìm kiếm có phạm vi và gợi ý chia module; không gửi dữ liệu ra dịch vụ ngoài. Các mẫu MCP ở `.fridaynight/templates/` chưa được tự bật.

Nhóm `documents` giữ công cụ cũ cho DOCX/PDF/PPTX/XLSX. Các thư viện Python, LibreOffice, công cụ render hoặc Node package chuyên ngành cần được cài theo task. Đọc hướng dẫn và điều khoản trong từng skill. Khi tạo tài liệu, đọc lại nội dung và render để kiểm tra bố cục; không coi file ghi thành công là đã kiểm chứng hình thức.

Xem [mapping command](COMMANDS.md), [danh mục skill](SKILLS.md), [báo cáo kiểm kê](../docs/inventory.md) và [báo cáo kiểm thử](../docs/verification.md).

Đã đối chiếu lại với bản source gốc: xem [báo cáo so sánh backup](../docs/backup-comparison-2026-10-28.md). `/skill:add` thêm reference/script vào skill hiện có; `/skill:optimize` mặc định chỉ tạo plan. Project đã cài giữ tài liệu trong `docs/` (tổng quan và yêu cầu, tóm tắt codebase, chuẩn code, kiến trúc hệ thống, hướng dẫn thiết kế, hướng dẫn deploy, roadmap); block instructions liệt kê các file, `/docs:init` tạo chúng và `/docs:update` giữ chúng cập nhật. `/docs:summarize` chỉ báo cáo từ tài liệu hiện có, chỉ quét source khi yêu cầu. `/plan:fast` dùng thông tin cục bộ; `/plan:two` lưu hai phương án chi tiết. Statusline Claude là tùy chọn: xem [hướng dẫn](../templates/statusline/README.md).

## Plugin Claude Code và eval

Với Claude có thể cài kit dạng plugin thay vì copy vào từng dự án: `claude plugin marketplace add /đường/dẫn/fridaynight` rồi `claude plugin install fridaynight@fridaynight` (thêm `fridaynight-web@fridaynight`… nếu cần). Lệnh có namespace: `/fridaynight:fnkit-plan`, `/fridaynight:plan-fast`. Hook SessionStart của plugin tự nạp chỉ dẫn của kit (plugin không ship được `CLAUDE.md`). Mỗi dự án chỉ nên dùng một cách cài.

Gợi ý prismantis: mỗi lần mở Claude mới (không tính resume, clear, compact), hook hiện một dòng gợi ý cài [prismantis](https://github.com/NahumLitvin/prismantis), plugin bên thứ ba (MIT) tô màu câu trả lời của Claude (bảng, code, sơ đồ mermaid, biểu đồ, theme). Chỉ bạn thấy dòng này, model không nhận. Chạy `/fnkit-prismantis` (`/fridaynight:fnkit-prismantis` khi dùng plugin) để cài hoặc tắt gợi ý. Bước cài làm theo README của prismantis nên luôn lấy bản mới nhất: `claude plugin marketplace add NahumLitvin/prismantis`, `claude plugin install prismantis@prismantis`, rồi `/reload` và `/prismantis setup`. FridayNight không ghim version và không bảo trì prismantis. Cần Claude Code 2.1.287 trở lên; tùy chọn `diagramHints` mặc định thêm khoảng 630 token vào mỗi prompt. Trạng thái nằm ở `~/.fridaynight/state.json` theo user: `installed` (đã cài) và `remind` (còn nhắc). Xóa file này hoặc chạy `node .fridaynight/hooks/adapter.cjs claude flag prismantis remind-on` để nhận lại gợi ý. Codex không hiện gợi ý.

Eval định tuyến: `npm run eval:routing -- --skill fnkit-plan,fnkit-fix --max-cost-usd 3`. Mỗi skill có 2 prompt nên kích hoạt và 2 prompt gần giống không nên kích hoạt (`kit/trigger-cases.json`). Eval gọi model thật nên tốn phí (khoảng $0.1–0.3 mỗi case).

