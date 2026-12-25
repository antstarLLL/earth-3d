# 资产下载与命名说明

运行一键下载：

```bash
npm run assets:download
```

## 目录结构

```
public/assets/
├── textures/
│   ├── earth_day_8k.jpg      # 地球白天主贴图 (2:1)
│   ├── earth_bump_4k.jpg       # 凹凸/地形
│   ├── earth_night_8k.jpg      # 夜光 emissiveMap
│   ├── earth_clouds_4k.png     # 云层
│   └── stars_8k.jpg            # 星空背景
├── geo/
│   └── countries-110m.json     # TopoJSON 国界 (world-atlas)
├── flags/                      # ISO alpha-2 小写 SVG (flagcdn)
├── icons/                      # UI 图标
└── previews/                   # 右侧说明卡缩略图（可后续替换）
```

## 手动下载来源

| 文件 | 推荐来源 |
|------|----------|
| earth_day_8k | [NASA Blue Marble](https://visibleearth.nasa.gov/images/57752/blue-marble-land-surface-shallow-water-and-shaded-topography) |
| earth_night_8k | [Night Lights 2012](https://visibleearth.nasa.gov/images/79765/night-lights-2012-map) |
| earth_clouds_4k | [NASA Visible Earth](https://visibleearth.nasa.gov/) / Solar System Scope |
| earth_bump_4k | [Solar System Scope Textures](https://www.solarsystemscope.com/textures/) |
| stars_8k | Solar System Scope / 公开 equirectangular 星空 |
| countries-110m | [world-atlas](https://github.com/topojson/world-atlas) / `npm i world-atlas` |
| flags/*.svg | [flagcdn.io](https://flagcdn.io/) / [flag-icons](https://github.com/lipis/flag-icons) |

## 压缩建议

单张贴图建议 &lt; 5MB，可用 Squoosh / `cwebp` 转 WebP（需同步改 `src/lib/globeStyles.ts` 路径）。

## 国家元数据

`src/data/countryMeta.json` 使用 **ISO 3166-1 alpha-2**（如 `CN`、`US`）与 GeoJSON 属性 `isoA2` 关联。
