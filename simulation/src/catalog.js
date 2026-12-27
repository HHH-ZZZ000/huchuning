// [label, marking, explanation, layer, anchor x/y/z, highlight width/height]
export const catalog={
  esp:{
    antenna:['PCB 天线','2.4 GHz','乐鑫模组的 2.4 GHz Wi-Fi 与蓝牙天线。铜线轮廓来自官方 STEP，表面按实物作深色阻焊处理。','module',-.43,28.38,.89,14.7,5.68],
    shield:['模组屏蔽罩','ESP32-S3-WROOM-1','微雪选用 ESP32-S3-WROOM-1-N16R8，配有 16 MB Flash 与 8 MB 八线 PSRAM。金属罩内器件未展开。','module',0,15.99,3.2,15.8,17.6],
    power:['线性稳压器','5 V → 3.3 V','板载 3.3 V 稳压电路。实装芯片完整料号待核实，雷达需独立供电。','parts',.05,-2.35,1.65,6.98,6.49],
    usb:['USB 接口','Type-C × 1','一个 Type-C 接口连接板载 CH334F。电脑可同时识别 ESP32-S3 原生 USB Serial/JTAG 和 CH343 串口。触点为示意。','parts',0,-28.09,3.25,9.58,7.71],
    pins:['双列排针','2 × 22 PIN','已焊黑色排针，间距 2.54 mm。IO35、IO36、IO37 在此八线 PSRAM 版本不可作为普通 GPIO 使用。','pins',11.43,21.67,1.36,2.54,7.62],
    rst:['复位按键','RESET','Type-C 右侧的复位键，按下可复位开发板。','parts',7.45,-28.57,2.05,3.1,4.5],
    boot:['下载按键','BOOT','Type-C 左侧的启动模式按键。与 RESET 配合可进入下载模式。','parts',-7.45,-28.57,2.05,3.1,4.5],
    bridge:['串口转换芯片','CH343P','连接 USB 集线器和主控 UART0。电脑通过这一路串口下载和调试，原生 USB 是另一条通道。','parts',-4.2,-12.25,.9,3.45,3.45],
    hub:['USB 集线器','CH334F','板载 USB Hub 将单个 Type-C 接口分给 CH343P 和 ESP32-S3 原生 USB。','parts',-5.7,-18.6,.6,4.38,4.38],
    rgb:['RGB 彩灯','GPIO38','板载可编程 RGB 灯，控制信号接 GPIO38。与右下方的 PWR 电源指示灯分开。','parts',-.2,-10.95,1.15,2.32,1.67],
    pwr:['电源指示灯','PWR','板上的 3.3 V 电源指示灯，位于 RESET 按键上方。','parts',6.65,-20.1,.79,2.12,1.12],
    board:['开发板基板','ESP32-S3-DEV-KIT-N16R8-M','微雪已焊排针版。板面丝印 ESP32-S3-DEV-KIT-NXRX。板框 63.3 × 25.4 mm，厚 1.6 mm，四角有直径 2 mm 的安装孔。','board',0,0,.06,25.4,63.3],
    sticker:['背面贴标','16','按到货板照片还原圆形贴标。容量以具体模组型号和硬件读取为准。','board',0,14.43,-1.74,5.8,5.8],
    smd:['贴片器件','外围电路','按微雪 NXRX 结构图及实物定位，未核实的料号与电气连接不作推断。']
  },
  ld:{
    aip:['雷达天线封装','U1 · 2T2R AiP','ADT6101P 集成两发两收封装天线。芯片收发范围为 57–64 GHz，LD6004 模组标称工作频段为 58–64 GHz。','parts',-4.5,0,1.06,10,5.3],
    header:['五针接口','P2 · 1.27 mm','背面尾部已焊 5 针，另一端为五个空孔。雷达用独立 3.3 V 稳压电源，持续输出大于 1 A，建议 2 A。与适配器或主控共地，TX 接对端 RX。针序和电平按实物核验。','pins',16.25,-.02,.75,2.45,6.45],
    led:['指示灯','LED1','左上角的 LED1，点亮逻辑待实测。','parts',-12.4,2.52,1,1.5,.92],
    d1:['贴片器件','D1 · LED_0805','来自厂家 STEP 的标号和封装名称，实际指示含义待核实。','parts',3.8,-2.35,1.16,2.4,1.5],
    pads:['圆形焊盘','FCS · CLK · MOSI','厂家 STEP 标记了焊盘名称。此处展示表面位置，未推定内部网络或调试功能。','board',4.75,.5,.51,5.7,3.2],
    ant:['贴片器件','ANT1','厂家 STEP 的器件位号，具体用途与料号待核实。','parts',3.7,2.8,1.2,1.8,.96],
    board:['雷达基板','HLK-LD6004 V1.0','海凌科 60 GHz 毫米波雷达。板框 35 × 7 mm，天线面印有 HLK-LD6004 和 V1.0。走线与过孔为示意。','board',0,0,0,35,7],
    passive:['贴片器件','R / C','按厂家 STEP 定位。元件参数及电气连接待核实。']
  }
};
for(const [id,x,y,w,h] of [['u2',-13.7,1.1,2.2,2.2],['u3',1.24,-.4,2.1,3],['u4',8.687,-1.066,3,3],['y1',-11.76,-1.54,1.9,2.3],['y2',11.645,1.634,2,2.5],['l2',3.55,-.98,1.6,2.7]]){
  const marking=id==='u3'?'U3 · ZB25VQ80':id.toUpperCase()+' · 料号待核实';
  const description=id==='u3'?'位置取自海凌科 STEP，顶面字样按实物照片还原。具体批次及连接待核实。':'位号和位置来自海凌科 STEP，具体型号、参数及板级连接待核实。';
  catalog.ld[id]=[id[0]==='u'?'集成电路':id[0]==='y'?'时钟器件':'电感',marking,description,'rear',x,y,-({u2:1.22,u3:1.61,u4:1.1,y1:1.39,y2:.99,l2:1.84})[id],w,h];
}
// Where a centre point is blank or hides another label, point to a visible feature.
export const calloutPoints={antenna:[-7.37,28.38],shield:[-7.15,15.99],usb:[-.8,-30.55],pads:[7,-.5]};
export const annotations={
  esp:[['antenna','shield','bridge','hub','boot','usb'],['pins','power','rgb','pwr','rst']],
  ld:[['led','ant','header'],['aip','d1','pads']],
  rear:[['y1','l2','u4'],['u2','u3','y2']]
};
export const sources=`
<p><b>微雪 ESP32-S3-DEV-KIT-N16R8-M</b><br>按<a target="_blank" rel="noopener" href="https://www.waveshare.net/shop/ESP32-S3-DEV-KIT-N16R8-M.htm">已焊排针版商品图</a>、<a target="_blank" rel="noopener" href="https://docs.waveshare.net/ESP32-S3-DEV-KIT-N8R8/">微雪器件布局与尺寸图</a>、<a target="_blank" rel="noopener" href="https://docs.waveshare.net/ESP32-S3-DEV-KIT-N8R8/Resources-And-Documents/">NXRX 系列结构文件与原理图</a>及到货照片校准。模组基板、天线、焊盘与屏蔽罩沿用<a target="_blank" rel="noopener" href="https://www.espressif.com/en/products/modules/esp32/esp32-s3-wroom-1">乐鑫 WROOM-1 官方 STEP</a>。</p>
<p><b>海凌科 HLK-LD6004 V1.0 · 测试套装 B</b><br>采用<a target="_blank" rel="noopener" href="https://www.hlktech.com/Goods-347.html">海凌科商品图、STEP 和规格书</a>，按到货板正背面核对天线封装、器件、焊盘与尾部排针。原图对照仅用于查看外观。</p>
<p><b>核实边界</b><br>天线铜线来自乐鑫模组模型。其余走线、过孔、未知器件引脚、罩面标识细节与内部结构均为仿真示意，拆解间距仅供观察。未取得完整电路网络。引线为标注，UART 动画为逻辑数据流，均不可用于实际接线。</p>
<p><b>场景实验</b><br>房间 4 × 3.6 m，中心为原点，Z 向上。拖动旋转、滚轮缩放、右键平移。覆盖按圆锥视场、距离和可选隔断射线计算，网格间隔 0.1 m；不含反射、水流或材料衰减，不能作为实际安装依据。人体姿态为脚本示意，导入轨迹仅显示目标点。AI 仅在合成序列上训练，所有告警和送达均为模拟。详见全段报告。</p>`;
