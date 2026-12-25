# 地形资产说明

## 架构概述

本项目采用 **全局纹理 + UV 映射** 方案，**不需要安装 GDAL**。

核心思路：
- 使用 Natural Earth 提供的全球阴影地形图（equirectangular 投影）作为唯一纹理
- 每个省份/城市 mesh 的顶点根据原始经纬度计算 UV 坐标
- 所有区域自动采样全球地形图中对应位置
- 水系数据在前端根据当前可视区域 bbox 动态过滤

## 依赖

- **Node.js** >= 18
- npm 依赖（自动安装）：`adm-zip`、`shapefile`
- **不需要 GDAL / QGIS**

```bash
npm install
```

## 下载地形资产

### 自动下载（推荐）

```bash
npm run terrain:download
```

此命令会：
1. 下载 Natural Earth 10m 阴影地形图 → `public/assets/terrain/global/ne_shaded_relief.jpg`
2. 下载 Natural Earth 河流数据 → 转换为 GeoJSON → `public/assets/hydro/global/rivers.geojson`
3. 下载 Natural Earth 湖泊数据 → 转换为 GeoJSON → `public/assets/hydro/global/lakes.geojson`

### 手动下载

如果自动下载失败，可手动下载：

**阴影地形图：**
- 下载: https://www.naturalearthdata.com/downloads/10m-raster-data/10m-shaded-relief/
- 保存到: `public/assets/terrain/global/ne_shaded_relief.jpg`

**河流：**
- 下载: https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-rivers-lake-centerlines/
- 解压后用 QGIS 或在线工具转换为 GeoJSON
- 保存到: `public/assets/hydro/global/rivers.geojson`

**湖泊：**
- 下载: https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-lakes/
- 解压后用 QGIS 或在线工具转换为 GeoJSON
- 保存到: `public/assets/hydro/global/lakes.geojson`

## 目录结构

```
public/assets/
├── terrain/
│   └── global/
│       ├── ne_shaded_relief.jpg      ← 全球阴影地形图（必需）
│       └── ne2_shaded_relief.jpg     ← 自然色彩地形图（可选）
├── hydro/
│   └── global/
│       ├── rivers.geojson            ← 全球河流（必需）
│       └── lakes.geojson             ← 全球湖泊（必需）
└── textures/
    └── terrain_noise_dark.png        ← 噪声 fallback（已包含）
```

## 前端 Fallback 优先级

地形模式纹理加载优先级：

1. **MapTiler 在线瓦片**（需配置 API key）→ 最高质量
2. **Natural Earth 离线地形底图** → 提示"当前使用 Natural Earth 离线地形底图。"
3. **程序噪声纹理** → 提示"暂无真实地形资产，当前使用程序地形纹理。"

不会出现灰色空白或错误页面。

## MapTiler 增强（可选）

如需更高质量的在线地形瓦片：

1. 在 https://www.maptiler.com/ 注册获取 API key
2. 在页面中设置 `window.__MAPTILER_KEY__ = "your_key"`
3. 或设置环境变量 `MAPTILER_KEY=your_key`

没有 MapTiler key 时自动使用 Natural Earth 离线底图。

## 生成噪声纹理

如需重新生成 fallback 噪声纹理：

```bash
node scripts/terrain/generate-noise-texture.js
```

输出：`public/assets/textures/terrain_noise_dark.png`

## 高级：使用 Docker GDAL（可选）

如果需要从 DEM 生成精确的省级地形资产（非必需），可使用 Docker 运行 GDAL：

```bash
docker run --rm -v $(pwd):/workspace osgeo/gdal gdalwarp ...
```

详见 `prepare-terrain.js` 脚本。此方案为可选增强，不影响基本功能。
