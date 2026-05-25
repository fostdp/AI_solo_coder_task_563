# 离子交换膜分离过程模拟系统 - 技术架构文档

## 1. 架构设计

```mermaid
graph TB
    subgraph "前端层"
        A["React组件"]
        B["Canvas渲染引擎"]
        C["Nernst-Planck计算器"]
        D["参数控制面板"]
        E["数据可视化面板"]
    end
    
    subgraph "后端层"
        F["Express API服务器"]
        G["快照控制器"]
        H["参数服务"]
    end
    
    subgraph "数据层"
        I["SQLite数据库"]
    end
    
    A --> B
    A --> C
    A --> D
    A --> E
    A --> F
    F --> G
    F --> H
    G --> I
    H --> I
```

## 2. 技术选型说明

- **前端**: React@18 + Vite + TailwindCSS@3
  - 初始化工具: npm create vite@latest
  - Canvas 2D API 进行高性能动画渲染
  - 状态管理: React useState/useReducer

- **后端**: Node.js + Express@4
  - RESTful API 设计
  - CORS 跨域支持

- **数据库**: SQLite3 + better-sqlite3
  - 轻量级文件型数据库
  - 无需额外服务进程
  - 适合本地存储模拟快照

## 3. 项目目录结构

```
ion-exchange-membrane-sim/
├── client/                 # 前端项目
│   ├── src/
│   │   ├── components/     # React组件
│   │   │   ├── CanvasSimulator.jsx
│   │   │   ├── ControlPanel.jsx
│   │   │   └── DataPanel.jsx
│   │   ├── utils/          # 工具函数
│   │   │   ├── nernstPlanck.js
│   │   │   └── canvasRenderer.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
├── server/                 # 后端项目
│   ├── src/
│   │   ├── controllers/    # 控制器
│   │   │   └── snapshotController.js
│   │   ├── services/       # 服务层
│   │   │   └── snapshotService.js
│   │   ├── db/             # 数据库
│   │   │   ├── init.js
│   │   │   └── schema.sql
│   │   └── server.js
│   └── package.json
└── package.json            # 根项目配置
```

## 4. 路由定义

### 前端路由
| 路由 | 用途 |
|-----|------|
| / | 主模拟界面 |

### 后端API路由
| 方法 | 路由 | 用途 |
|-----|------|------|
| GET | /api/snapshots | 获取所有模拟快照 |
| GET | /api/snapshots/:id | 获取单个快照详情 |
| POST | /api/snapshots | 保存新的模拟快照 |
| DELETE | /api/snapshots/:id | 删除指定快照 |

## 5. API 定义

```typescript
// 模拟参数类型
interface SimulationParams {
  current: number;           // 电流强度 (A/m²)
  flowRate: number;          // 流速 (m/s)
  membranePotential: number; // 膜电位 (V)
  boundaryLayerThickness: number; // 边界层厚度 (m)
}

// 浓度分布数据
interface ConcentrationData {
  position: number[];        // 位置坐标数组
  cationConcentration: number[]; // 阳离子浓度
  anionConcentration: number[];  // 阴离子浓度
}

// 快照数据类型
interface Snapshot {
  id: number;
  name: string;
  timestamp: string;
  params: SimulationParams;
  concentrationData: ConcentrationData;
}

// API 响应格式
interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}
```

## 6. 服务器架构

```mermaid
graph LR
    A["客户端请求"] --> B["Express路由"]
    B --> C["控制器层"]
    C --> D["服务层"]
    D --> E["数据库层"]
    E --> F["SQLite文件"]
```

## 7. 数据模型

### 7.1 数据库表结构

```mermaid
erDiagram
    SNAPSHOTS {
        INTEGER id PK
        TEXT name
        REAL current
        REAL flow_rate
        REAL membrane_potential
        REAL boundary_layer_thickness
        TEXT concentration_data
        DATETIME created_at
    }
```

### 7.2 DDL 语句

```sql
-- 快照表
CREATE TABLE IF NOT EXISTS snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  current REAL NOT NULL,
  flow_rate REAL NOT NULL,
  membrane_potential REAL NOT NULL,
  boundary_layer_thickness REAL NOT NULL,
  concentration_data TEXT NOT NULL, -- JSON格式存储浓度分布
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_snapshots_created_at ON snapshots(created_at);
```

## 8. Nernst-Planck 方程实现

简化的 Nernst-Planck 方程用于计算离子通量:

```
J = -D (dc/dx) - (zF/RT) D c (dφ/dx) + c v

其中:
- J: 离子通量
- D: 扩散系数
- dc/dx: 浓度梯度
- z: 离子电价
- F: 法拉第常数
- R: 气体常数
- T: 温度
- dφ/dx: 电位梯度
- v: 流速
```
