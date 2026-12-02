# 主機初始化與軟體分發

Ops 在 CMDB 選「主機初始化與軟體分發」，依同一個 CI 編號追蹤主機。T-0004 使用既有示範引擎、資源池權限與稽核，流程在瀏覽器內執行。畫面上的 OS、Agent、JVM 與 OSS 回報皆為模擬結果。

## 第一次如何啟動

| 來源 | OS 與首次執行 | 註冊點 |
| --- | --- | --- |
| AWS EC2 | Terraform 指定 AMI 與 user data，示範建機成功後進入待註冊 | 支援 cloud-init 的 Linux 映像在首次開機執行 bootstrap |
| 阿里雲 ECS | Terraform 指定 ECS 鏡像與 user data，流程與 EC2 共用，鏡像 ID 由各自供應商解析 | 具備對應首次開機能力的 Linux 映像執行 bootstrap |
| 自建機房，有 OS | 沿用原有磁碟與 OS，維運人員透過既有管理通道執行版本固定的註冊腳本 | 首次回報對應既有 CMDB 主機 |
| 自建機房，全新裸機 | 機房裝機端透過 PXE/iPXE 或管理控制器的虛擬媒體啟動安裝環境，寫入 OS 映像 | OS 成功首次開機後才開始註冊 |

雲端演練使用 CMDB 預登記的獨立示範目標。待建機時卡片上的 CI 編號只識別預定主機；Terraform 完成後才進入等待該實例註冊的狀態。雲端建立與主機內首次執行有各自的成功條件。正式整合時應保存 Terraform 回傳的 instance ID，等管理 Agent 用獨立的短效註冊資料完成登記，再派送軟體。若 VM 鏡像已預裝 Agent，首次開機仍要取得屬於該實例的身分。裸機若採 Ironic，須先確認管理控制器能力、裝機網路與目標磁碟，OS 安裝與資料清除的批准由機房裝機流程負責。既有 OS 路徑只安裝管理 Agent。機房若提供私有雲或虛擬化平台，可讓該平台從 VM 模板建立實例，傳入首次開機設定，再銜接同一個註冊點；具體 adapter 取決於現場平台。技術參考見 [AWS provider](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/instance)、[阿里雲 provider](https://registry.terraform.io/providers/aliyun/alicloud/latest/docs/resources/instance) 與 [Ironic 開機介面](https://docs.openstack.org/ironic/latest/install/refarch/common.html)。

## 註冊後的交付

Agent Server 為單一主機建立固定版本任務。主機管理 Agent 領取任務，讀取對應的 OSS 清單，依序安裝 JDK、配置應用 JVM 載入 SkyWalking Java Agent，再向 Server 回報。正式接線時，清單應指定物件版本、檔案摘要、預期 JDK 與探針版本；主機須核對授權與內容完整性後執行。安裝完成須有該 JVM 的載入證據。此版本使用固定的模擬鏡像與軟體清單，OSS 路徑僅供辨識。

模擬 API 的 `GET /host-initializations` 列出 Ops 資源池內符合示範計畫的主機，含起始方法、鏡像、目標版本、進度與最近回報。`POST /host-initializations/{id}/advance` 推進一個步驟；`POST /host-initializations/{id}/retry` 只讓失敗主機以相同清單重新排隊。命令攜帶目前版本並沿用共用冪等鍵。過期版本、錯誤狀態與越權主機不能推進；每次狀態變化可依主機的 correlation ID 查稽核。重新整理可接續上一步。自建機房的既有 OS 案例第一次領取清單固定逾時，供演練單機重試。
