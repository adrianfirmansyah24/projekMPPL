import React, { useState } from 'react';
import { ZoomOut, Maximize2 } from 'lucide-react';

export default function IndonesiaMap({ provinceData = {}, selectedCode, highlightedCodes = null, onSelectProvince }) {
  const [isZoomed, setIsZoomed] = useState(false);

  // Helper to determine fill color based on stunting value
  const getFillColor = (code) => {
    const data = provinceData[code];
    if (data) {
      const val = parseFloat(data.stunting);
      if (!isNaN(val)) {
        if (val > 30) return '#f43f5e'; // Rose-500 (Red)
        if (val > 20) return '#f59e0b'; // Amber-500 (Orange/Yellow)
        return '#10b981'; // Emerald-500 (Green)
      }
    }
    return '#64748b'; // Default Slate-500
  };

  // Determine opacity for each province
  const getOpacity = (code) => {
    if (isZoomed) {
      return selectedCode === code ? 1 : 0;
    }
    if (selectedCode === code) return 0.95;
    if (highlightedCodes) {
      return highlightedCodes.includes(code) ? 0.75 : 0.15;
    }
    return 0.45;
  };

  // Determine stroke width
  const getStrokeWidth = (code, scale = 1) => {
    if (isZoomed && selectedCode === code) return 2 / scale;
    if (selectedCode === code) return 1.5;
    if (highlightedCodes && highlightedCodes.includes(code)) return 1.2;
    return 0.8;
  };

  const provincesList = [
    { code: 'AC', d: 'M85.1,60.2 L76.1,72.6 L80.6,81.6 L79.7,82.8 L77.4,83.4 L81.8,92.8 L83.1,107.9 L75.7,105.9 L71.6,91.3 L57.3,73.5 L50.6,72.6 L31,52.1 L23.9,32.7 L32.1,30.5 L47.8,39.8 L69.9,38.9 L78,47 L79.9,54.9 L85.7,57.4 L85.7,58.9 L85.1,60.2 Z' },
    { code: 'SU', d: 'M85.1,60.2 L83.4,64.3 L90.6,66.4 L114.8,85.1 L120,90.3 L119.6,94.6 L126.6,99.2 L125.7,114.9 L129.1,119.4 L128.2,122.9 L121.6,124.7 L123.7,138.6 L116.7,135.8 L118.2,145 L110,143.6 L103.2,150.4 L95.6,123.7 L96.6,118.3 L83.1,107.9 L81.8,92.8 L77.4,83.4 L79.7,82.8 L80.6,81.6 L76.1,72.6 L85.1,60.2 Z' },
    { code: 'SB', d: 'M103.2,150.4 L110,143.6 L118.2,145 L116.7,135.8 L117.6,135.4 L119.1,136.1 L125.1,139.8 L125.6,148.2 L135.6,151.8 L136.7,162.6 L156.4,177.3 L153.9,188.5 L149.8,192.9 L142.5,192.9 L144.9,207.7 L143.1,208.7 L140.6,210.7 L139.8,209.6 L137.9,207.5 L137.2,198.2 L128,183.7 L126.9,175.2 L114.7,156.2 L103.2,150.4 Z' },
    { code: 'RI', d: 'M158.3,176 L156.9,177.4 L153,176.3 L139.9,162.5 L136.9,163.1 L136.3,149.6 L132.1,151.5 L125.6,148.2 L121.1,125.3 L128.7,122 L128.4,116.3 L125.7,115.3 L126.6,99.3 L132.9,108.7 L133.4,108.3 L135.5,109.3 L135.8,104.7 L141.1,104.8 L148.2,117.8 L151.2,119.2 L155,118.6 L160.1,123.2 L163,124.9 L162.5,130.6 L163.3,130.4 L163.6,128.2 L168.2,137.5 L177.9,139.4 L182.1,144.9 L168.1,150.9 L177.2,150 L186.5,143.4 L195.1,150.5 L196.2,155.8 L189.1,156.5 L188.8,163.4 L190.9,160.4 L194.2,161.2 L195.7,163.1 L188,167.1 L189.7,172.7 L180.2,172.4 L172.8,180.5 L166.1,175.9 L158.3,176 Z' },
    { code: 'JA', d: 'M145.9,206.2 L142.5,192.9 L149.8,192.9 L159.7,175.1 L172.8,180.5 L180.2,172.3 L189.6,172.7 L195,177.5 L208.3,180.7 L210.3,192.8 L190,196.8 L189,207.6 L185.5,203.4 L182.5,207.9 L177.6,206.8 L172,215.1 L157.4,216.2 L145.9,206.2 Z' },
    { code: 'SS', d: 'M235.7,247 L226.8,238.4 L220.2,248.3 L206.6,253.9 L206.2,264.1 L197.3,264.8 L182.6,245 L172.7,240.3 L179.8,230.5 L171.9,229.6 L161.3,217 L165.6,213.7 L172,215.1 L177.6,206.8 L182.5,207.9 L185.5,203.4 L189,207.6 L190,196.8 L206,195 L208.4,191.7 L210.3,192.8 L210.9,193.9 L209.5,198.1 L217,200.2 L217.1,206.4 L232.3,208.7 L236.2,220.3 L240.9,222.1 L241.6,227.8 L236.3,236.6 L239.1,241.1 L235.7,247 Z' },
    { code: 'BE', d: 'M195.5,262.1 L190.7,264.8 L178,255.3 L140.6,210.7 L145.9,206.2 L168.8,223.5 L171.9,229.6 L179.8,230.5 L172.7,240.3 L182.6,245 L195.5,262.1 Z' },
    { code: 'LA', d: 'M195.6,262.1 L197.3,264.8 L206.2,264.1 L206.6,253.9 L220.2,248.3 L226.8,238.4 L235.8,247.1 L238,254.8 L235.5,285.3 L234.2,285.7 L232.1,285.1 L225.8,276.6 L223,284.7 L211.9,277.7 L214.4,287.4 L211.9,287.5 L192,264.9 L195.6,262.1 Z' },
    { code: 'BB', d: 'M222.1,200.5 L229.3,190.2 L234.6,195.1 L235.1,189.6 L240.2,190.4 L245.6,208.8 L256,212.6 L251.7,220.4 L254.9,223.4 L250.4,224.7 L239.3,217.9 L234.7,202.9 L222.1,200.5 Z' },
    { code: 'KR', d: 'M282.4,72.8 L283.8,71.5 L285.5,73.1 L279.2,66.6 L281.5,65.2 L284.4,61.5 L288.2,69.8 L285.9,74.3 L282.4,72.8 Z' },
    { code: 'JK', d: 'M254.4,290.9 L259.4,290.9 L258.3,297 L254.4,290.9 Z' },
    { code: 'JB', d: 'M247.9,310.7 L249.3,295.9 L258.3,297 L260.8,286.9 L266.1,287.9 L273.1,294.3 L287.2,295 L292.1,306 L296.6,305.5 L296.6,305.5 L295.6,313.4 L291.1,314.9 L296.1,326.1 L285.2,329 L267.9,322.1 L250.4,320.1 L247.4,318 L250.9,310.7 L248.8,310.1 L247.9,310.7 Z' },
    { code: 'JT', d: 'M296.6,305.5 L328.8,309.9 L334.6,298.9 L336.8,298 L338.4,297.9 L344.2,304.2 L349.9,302.6 L351.3,303.1 L353.9,305.6 L348.8,319 L342.9,317 L346.3,330 L338.1,338 L335.7,329.3 L330.9,328.8 L330,327.7 L328.9,323 L322.9,325.5 L320.9,330.9 L296.1,326.1 L291.1,314.9 L295.6,313.4 L296.6,305.5 Z' },
    { code: 'YO', d: 'M320.2,330.8 L322.9,325.5 L328.9,323 L330,327.7 L330.9,328.8 L335.7,329.3 L336.7,337.8 L320.2,330.8 Z' },
    { code: 'JI', d: 'M353.9,305.6 L370.9,307.8 L376.9,324.1 L383.1,327.7 L400.6,324.6 L409,329 L406.7,342.7 L411.8,350 L384.9,339.7 L373.4,343.2 L338.1,338 L346.3,330 L342.9,317 L348.8,319 L353.9,305.6 Z' },
    { code: 'BT', d: 'M254.4,290.9 L255.3,296.9 L248.6,296.9 L250.2,305.9 L247.6,311 L239.8,307 L224.8,307.2 L227.5,303.5 L229.3,307.3 L233,299.7 L236.3,299.3 L240.4,286.4 L254.4,290.9 Z' },
    { code: 'BA', d: 'M423.9,349.6 L421.7,351.9 L422.8,348.2 L411.5,342 L408.8,335.4 L417.1,337.7 L423.6,334.6 L434,341.2 L423.9,349.6 Z' },
    { code: 'NB', d: 'M472.5,344.6 L476,349.5 L485.2,347.9 L473.8,338.6 L478.5,335.1 L486.1,341.6 L493.1,339.8 L493.3,344.3 L496.1,339.6 L497.9,339.6 L500.2,340.3 L503.2,348.9 L495,348.8 L499,351.3 L488.7,353.1 L488.3,347.7 L482.3,352.9 L460.3,358.1 L454.6,355.1 L455.6,346.6 L462.4,341.6 L472.5,344.6 Z' },
    { code: 'NT', d: 'M572.4,342.3 L578,339.5 L575.7,335.8 L579.5,336.5 L576.8,346.5 L556.4,352.9 L547.7,351 L540,354.7 L536.5,351.6 L516,349.7 L518.3,343.7 L528.8,338.6 L550.1,347.1 L560.5,343.2 L564.5,347.3 L569.6,347 L572.4,342.3 Z' },
    { code: 'KB', d: 'M404.1,124.2 L399.5,123.3 L392.7,128.5 L379.6,124.3 L380.7,120.7 L370,120.4 L364.2,123.3 L362.9,130.3 L356.4,133.6 L344.6,131.4 L331.1,136.5 L313.2,119.6 L312.5,109.7 L306.8,112.4 L298.1,129.7 L298.3,148 L305,155 L302.6,167.7 L313.1,170.5 L321.3,185.6 L318,196.2 L322.4,200.7 L325.3,221.4 L331.3,218.6 L333,223.1 L342.9,216.5 L341.8,200.4 L337.2,191.8 L351,182.4 L352.9,177.1 L364.2,169.2 L371.4,171 L384.5,166.6 L388.8,157.2 L385.5,150.2 L395.4,143 L397.8,132.3 L404.4,129.8 L404.1,124.2 Z' },
    { code: 'KT', d: 'M435.1,184.8 L436.9,181.3 L427.9,173.8 L425.1,165.6 L426.2,156.9 L418.6,159.8 L415.9,153.7 L417.9,148.6 L422.6,147.2 L419.2,138.6 L408.2,144.5 L402.5,140.1 L396.9,140.8 L385.5,150.2 L388.8,157.2 L384.5,166.6 L371.4,171 L364.2,169.2 L337.2,191.8 L340.1,193.3 L343.4,215.2 L334.7,222 L339.7,223.7 L348.2,220.1 L351.1,222.5 L354.4,218.8 L356.8,234.2 L365.1,229.2 L371.3,232.2 L380.2,225.8 L380.6,221.7 L386.7,228.3 L391.9,225.9 L392.5,232.6 L401.1,229.1 L406.9,232.5 L411.9,218.1 L425.8,205 L429,190.2 L435.1,184.8 Z' },
    { code: 'KS', d: 'M451.2,209 L437.2,208.6 L432.4,188.6 L435.1,184.8 L431.5,186.2 L427.6,193.8 L428.2,201.3 L411.9,218.1 L407.2,229.4 L412.3,236.7 L412.4,248 L439.4,235.7 L443.7,227.3 L441.4,225.7 L445.5,225 L441.7,222 L442.4,218.4 L445.3,222.3 L448.2,213.1 L444.9,214.1 L451.2,209 Z' },
    { code: 'KI', d: 'M479.7,101.4 L474.8,103.6 L466.3,97.2 L454.2,101.4 L448.7,99.8 L442.6,118.6 L435.2,127.6 L425,132.3 L408.1,121.7 L403.3,124.9 L404.4,129.8 L397.8,132.3 L396.9,140.8 L402.5,140.1 L404.4,143.8 L419.6,139.1 L422.6,147.2 L417.9,148.6 L415.9,153.7 L418.6,159.8 L426.2,156.9 L424.4,162.4 L427.6,173.4 L436.9,181.3 L432.4,188.6 L437.2,208.6 L451.2,209 L451.7,203.8 L447.3,202.4 L449,195 L445,195.3 L465,175.7 L471.2,146.3 L475,138.8 L480.6,138.2 L477.8,131 L487.2,137.7 L495.9,137.7 L499.8,133.6 L474,110.3 L473.7,107.2 L481.9,105 L479.7,101.4 Z' },
    { code: 'KU', d: 'M479.7,101.4 L475.7,94.5 L467.1,89.9 L468.9,85.3 L464.3,84.8 L468.2,80.2 L464.5,75.5 L460.3,75.7 L474.6,70.7 L468.3,66.2 L467.8,63.7 L471.7,62.7 L465,58.4 L443.4,58 L441.5,60.5 L437.6,58 L431.4,68.4 L431.3,85.5 L422.1,92.6 L421.9,97.7 L425,99.8 L414.8,106.9 L417.6,112.9 L411.8,123 L417,129.6 L427.3,131.9 L442.6,118.6 L448.7,99.8 L454.2,101.4 L466.3,97.2 L474.8,103.6 L479.7,101.4 Z' },
    { code: 'SA', d: 'M589.3,148.2 L589.9,141.4 L582.3,134.9 L602.8,134.9 L611.7,129 L610.7,125.4 L616.6,122.9 L619.9,116.6 L624.9,122.1 L610.2,145 L589.3,148.2 Z' },
    { code: 'GO', d: 'M563.8,132.3 L576.9,137.4 L582.3,134.9 L589.9,141.4 L589.3,148.2 L581.4,144.2 L546.9,145 L543.4,140.2 L563.8,132.3 Z' },
    { code: 'ST', d: 'M511,174.7 L514.5,170.2 L517.6,174.7 L516.4,159.8 L512.1,155.8 L516.7,158 L515.5,151.2 L518.1,150.4 L520.3,140.8 L527,133.6 L526.6,136.6 L531.5,138.5 L536.7,126.2 L538.6,126 L539.5,125.6 L548.9,126.3 L551.2,131.8 L563.8,132.3 L545.9,137.2 L543.4,140.2 L546.9,145 L538.1,146.8 L530.6,144.1 L523.2,150.6 L520.2,159.5 L521.1,169.6 L530.1,177.8 L533.8,187.1 L542.3,187.2 L553,173.5 L559,177.7 L564,173.1 L578.3,172.6 L576.2,169.7 L582.3,168.3 L589,172.6 L587,178.6 L582,174.2 L575.8,176.7 L567.8,188.6 L557.6,192.8 L553.7,198.7 L545.9,195.5 L566.4,220.3 L566.1,221.3 L565,222.7 L569.7,226.2 L566.3,228.2 L554,212.2 L534.1,204.7 L528,197.5 L526.6,201.2 L516.8,201.1 L518.1,195.5 L508.6,185.2 L512.1,181.5 L511.4,178.3 L511,174.7 Z' },
    { code: 'SR', d: 'M503.3,233.1 L498.1,233.9 L495.5,224.5 L497.7,219.8 L495.1,217.4 L502.9,210.4 L507.3,196.8 L506.1,183.9 L511.1,174.7 L511.6,183.5 L508.5,185.7 L513.9,187.8 L518.2,196.3 L512.3,204.6 L515.2,215.1 L509.9,216.5 L512.6,224.7 L507.9,226.5 L509.8,233 L503.3,233.1 Z' },
    { code: 'SN', d: 'M511.8,256.8 L512.8,243.6 L509,238.1 L507.8,226.9 L512.6,224.9 L509.9,216.5 L515.2,215.2 L512.6,203.6 L519.9,199.2 L526.7,201.2 L528,197.4 L531.6,202.7 L534.1,204.7 L554.3,212.4 L556,215.8 L546.1,223.8 L542,217.2 L539.7,218.5 L539.5,218.2 L541.1,212.9 L531.3,214.9 L523.8,221.5 L528.4,228.1 L526.6,246.8 L529.2,259.1 L525.4,269.9 L529.5,280.5 L526.3,277.9 L515.7,282.3 L508.8,279.9 L507.1,273.9 L511.8,256.8 Z' },
    { code: 'SG', d: 'M539.7,218.6 L541.6,217.3 L546.3,223.7 L555.9,215.8 L565.5,225.3 L567.8,231.2 L564.8,231.1 L563.9,235.7 L573.4,242.2 L572.9,247.3 L576.8,245.7 L578.1,252.8 L561.7,256.4 L559.8,264.3 L551.3,261.9 L549.1,259.6 L549.2,257.4 L552,245.7 L537.5,233.9 L541,226.3 L539.7,218.6 Z' },
    { code: 'MA', d: 'M736.6,232.7 L736.6,241.7 L718.5,229.6 L709.9,229.1 L711.3,231.3 L710.6,232.6 L699.2,230.1 L697.8,226.6 L689,232.4 L683.8,223.7 L678.2,234.2 L677.3,226.4 L683.2,219.2 L700.5,217.6 L702.5,221.4 L709.4,217.3 L726.8,221.6 L736.6,232.7 Z' },
    { code: 'MU', d: 'M674.8,137.4 L683.3,130.6 L683.2,125.3 L694.4,120.6 L693.7,131.8 L684.1,137.7 L693.8,143.4 L693.5,148 L696,148.6 L696.9,149.8 L680.8,144.9 L677.4,148.7 L679.7,161.5 L687,175.3 L673.2,160.2 L674.6,148.6 L670.5,143.3 L672.8,137 L668,131.6 L671.6,116.4 L681,106.6 L677,112.8 L680.4,117.7 L680,125.9 L672.5,134 L674.8,137.4 Z' },
    { code: 'PB', d: 'M813.2,218.3 L804.1,230.9 L825.2,239 L817.5,250 L812.6,247.1 L813.2,244.1 L819.3,243.3 L810.1,245.4 L806.6,241.8 L805.8,245.5 L802.7,238.7 L799.2,241.4 L796.7,234.6 L796.3,238.4 L795,236.6 L793.8,237.1 L793.4,227.3 L796.7,222.6 L798.5,224.9 L796,220.1 L792.7,231.5 L787.8,229.7 L791.6,234.9 L788.2,237.6 L789.3,233.7 L784.6,235.4 L788,235.5 L787.9,238.8 L789.2,241.3 L784.7,238.7 L788.1,242.3 L779.1,246.8 L774.5,236.4 L778.8,234.5 L776.9,228.9 L773.3,229.2 L767,220.8 L759.6,220.5 L761.3,217.5 L760.8,217.1 L759,217 L763.9,214.5 L775.8,217.5 L780.8,211 L784.3,209.1 L784.2,212.2 L787.6,211.7 L784.6,216 L788.5,216.9 L788.5,211.2 L789.8,216.2 L793.3,212.3 L793,219.3 L793.8,213.7 L798.6,215.9 L796.4,209.9 L800.3,212.9 L799,201 L792.5,205.2 L793.4,202.9 L789.1,202.1 L791.1,205 L789.5,202.8 L789.7,205.1 L766.3,206.3 L760.8,201.6 L765.5,198.5 L761.7,200.5 L761.7,197.1 L766.8,195.9 L759.3,199.2 L761.5,196.6 L758.4,195.8 L761.8,195.3 L760.1,193 L763,190.5 L758.2,193.8 L759.7,187 L756.2,191.4 L754.4,184.2 L750.5,188.4 L751.4,183.1 L749,189.2 L747,184.1 L745.7,189 L738.6,187.3 L745,179.6 L744.5,173.8 L757,171.2 L768.4,163.2 L787.9,172 L799.5,171.5 L805.6,185.4 L801.3,192.7 L803.5,207.7 L809.2,219.2 L809.2,212.2 L812.6,210.5 L813.2,213.6 L813.2,218.3 Z' },
    { code: 'PA', d: 'M933.7,210.6 L934.1,214 L940.1,213.4 L940,295.8 L936.7,303.9 L939.6,308.7 L940.2,333.3 L940,358.2 L919.7,337.5 L921.3,331.6 L918.5,335.7 L901.4,335.8 L898.7,340.3 L896.7,335.9 L902.3,323.7 L893.4,315.5 L908.5,316.3 L908.1,314 L913.3,317.7 L916.6,313 L916.6,313 L913.8,317.4 L912.6,314.6 L910.1,317 L888.6,296.9 L885,286.2 L890.8,286.4 L888.1,283 L883.3,284.6 L888.5,281.3 L884.9,279.9 L885.6,275.7 L881.1,277.9 L885.7,272.6 L880.5,276.4 L882.8,270.9 L880.6,277.9 L877.5,274.7 L882.4,268.9 L874.8,275 L879.4,268.5 L874.4,272.8 L877.1,267.9 L871.4,269.1 L873.6,263.6 L869.9,269.9 L870,263.6 L868.6,269.3 L869.2,264.1 L865.8,266.8 L868.8,263.1 L865.7,267.2 L864.7,262.6 L863.6,266.9 L863,261.7 L862.2,266.1 L861.9,261.9 L859.5,265.3 L860.2,262.9 L854.9,260.8 L854.9,263.8 L841.1,257.5 L841.5,254.5 L824,254.7 L817.5,250 L825.2,239 L804.1,230.9 L813.2,218.3 L813.8,221.5 L814.8,222 L817.1,219.7 L817.2,227.8 L830,230.2 L845.3,212.5 L847.9,204.9 L865.2,202.6 L863.1,194.9 L869.5,196.4 L866.6,193.1 L876.7,188 L879.1,192.3 L882.6,192.1 L879.6,189.5 L893.1,195.3 L915,208 L933.7,210.6 Z' },
  ];

  const PROVINCE_FULL_NAMES = {
    AC: 'Aceh',
    SU: 'Sumatera Utara',
    SB: 'Sumatera Barat',
    RI: 'Riau',
    JA: 'Jambi',
    SS: 'Sumatera Selatan',
    BE: 'Bengkulu',
    LA: 'Lampung',
    BB: 'Bangka Belitung',
    KR: 'Kep. Riau',
    JK: 'Jakarta',
    JB: 'Jawa Barat',
    JT: 'Jawa Tengah',
    YO: 'Yogyakarta',
    JI: 'Jawa Timur',
    BT: 'Banten',
    BA: 'Bali',
    NB: 'Nusa Tenggara Barat',
    NT: 'Nusa Tenggara Timur',
    KB: 'Kalimantan Barat',
    KT: 'Kalimantan Tengah',
    KS: 'Kalimantan Selatan',
    KI: 'Kalimantan Timur',
    KU: 'Kalimantan Utara',
    SA: 'Sulawesi Utara',
    GO: 'Gorontalo',
    ST: 'Sulawesi Tengah',
    SN: 'Sulawesi Selatan',
    SG: 'Sulawesi Tenggara',
    SR: 'Sulawesi Barat',
    MA: 'Maluku',
    MU: 'Maluku Utara',
    PB: 'Papua Barat',
    PA: 'Papua',
  };

  const labelsList = [
    { code: 'AC', x: 56.7, y: 73.7, size: 6 },
    { code: 'SU', x: 95.2, y: 118.1, size: 5.5 },
    { code: 'SB', x: 124.5, y: 182.2, size: 5.5 },
    { code: 'RI', x: 165.4, y: 140.3, size: 6 },
    { code: 'JA', x: 175.3, y: 193.7, size: 6 },
    { code: 'SS', x: 201, y: 229.1, size: 5.5 },
    { code: 'BE', x: 173, y: 241.4, size: 5.5 },
    { code: 'LA', x: 216.3, y: 265.1, size: 6 },
    { code: 'BB', x: 252.8, y: 211.5, size: 5 },
    { code: 'KR', x: 224.4, y: 124.4, size: 5 },
    { code: 'JK', x: 256.6, y: 290, size: 5 },
    { code: 'JB', x: 272.7, y: 308.2, size: 6 },
    { code: 'JT', x: 322.3, y: 318.9, size: 6 },
    { code: 'YO', x: 329, y: 334.8, size: 5 },
    { code: 'JI', x: 383.3, y: 323.8, size: 6 },
    { code: 'BT', x: 240, y: 299.7, size: 5.5 },
    { code: 'BA', x: 423.3, y: 344, size: 5.5 },
    { code: 'NB', x: 473.5, y: 346.2, size: 5 },
    { code: 'NT', x: 568.2, y: 356.5, size: 5.5 },
    { code: 'KB', x: 334.9, y: 161.4, size: 6 },
    { code: 'KT', x: 388.1, y: 186.3, size: 6 },
    { code: 'KS', x: 436, y: 221.4, size: 5.5 },
    { code: 'KI', x: 457.3, y: 148.8, size: 6 },
    { code: 'KU', x: 458.2, y: 84.8, size: 6 },
    { code: 'SA', x: 621.2, y: 110, size: 5.5 },
    { code: 'GO', x: 567.5, y: 140, size: 5.5 },
    { code: 'ST', x: 552.2, y: 176, size: 6 },
    { code: 'SN', x: 525.2, y: 262.2, size: 5.5 },
    { code: 'SG', x: 569.8, y: 255.5, size: 5.5 },
    { code: 'SR', x: 506.7, y: 208.4, size: 5 },
    { code: 'MA', x: 734.1, y: 279, size: 6 },
    { code: 'MU', x: 667.5, y: 158.6, size: 6 },
    { code: 'PB', x: 768.8, y: 200.7, size: 6 },
    { code: 'PA', x: 871.4, y: 254.3, size: 7.5 }
  ];

  // Helper to parse path bounding box
  const parseBBox = (d) => {
    const nums = d.match(/-?\d+(\.\d+)?/g);
    if (!nums || nums.length < 2) return { centerX: 480, centerY: 200, width: 960, height: 400 };
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < nums.length; i += 2) {
      const x = parseFloat(nums[i]);
      const y = parseFloat(nums[i+1]);
      if (!isNaN(x) && !isNaN(y)) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
    const width = maxX - minX;
    const height = maxY - minY;
    return {
      centerX: (minX + maxX) / 2,
      centerY: (minY + maxY) / 2,
      width,
      height
    };
  };

  const getTransform = () => {
    if (!isZoomed || !selectedCode) {
      return { transform: 'translate(0px, 0px) scale(1)', scale: 1 };
    }
    const prov = provincesList.find(p => p.code === selectedCode);
    if (!prov) return { transform: 'translate(0px, 0px) scale(1)', scale: 1 };

    const bbox = parseBBox(prov.d);
    const padding = 35;
    const targetW = bbox.width + padding * 2;
    const targetH = bbox.height + padding * 2;

    const scaleX = 960 / targetW;
    const scaleY = 400 / targetH;
    let scale = Math.min(scaleX, scaleY);
    scale = Math.min(Math.max(scale, 1.8), 4.2);

    const tx = 480 - bbox.centerX * scale;
    const ty = 200 - bbox.centerY * scale;

    return {
      transform: `translate(${tx}px, ${ty}px) scale(${scale})`,
      scale
    };
  };

  const currentTransform = getTransform();

  const handleProvinceClick = (code) => {
    onSelectProvince(code);
    setIsZoomed(true);
  };

  return (
    <div className="relative w-full overflow-hidden bg-slate-900/80 rounded-3xl p-4 border border-nura-foreground/10 select-none shadow-2xl">
      {/* Interactive Controls Bar */}
      <div className="absolute top-4 left-4 right-4 z-10 flex justify-between items-center pointer-events-none">
        <div className="flex items-center gap-2 px-3.5 py-1.5 bg-slate-900/90 backdrop-blur-md rounded-2xl border border-white/10 text-xs font-semibold text-white shadow-xl pointer-events-auto">
          <div className={`w-2 h-2 rounded-full ${isZoomed ? 'bg-emerald-400 animate-pulse' : 'bg-blue-400'}`}></div>
          {isZoomed ? (
            <span>Tampilan Zoom: <strong className="text-emerald-400 font-bold">{provinceData[selectedCode]?.name || PROVINCE_FULL_NAMES[selectedCode]}</strong></span>
          ) : (
            <span className="text-slate-300">💡 Klik wilayah provinsi untuk melihat tampilan zoom animasi</span>
          )}
        </div>

        {isZoomed && (
          <button
            onClick={(e) => { e.stopPropagation(); setIsZoomed(false); }}
            className="pointer-events-auto flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 active:scale-95 text-white text-xs font-bold rounded-2xl shadow-lg shadow-emerald-500/25 border border-emerald-400/30 transition-all cursor-pointer backdrop-blur-md"
          >
            <ZoomOut className="w-4 h-4" />
            <span>Kembali ke Peta Indonesia</span>
          </button>
        )}
      </div>

      <svg 
        viewBox="0 0 960 400" 
        id="indonesia-svg" 
        className="w-full h-auto drop-shadow-2xl"
      >
        <defs>
          <filter id="glow">
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <g style={{
          transform: currentTransform.transform,
          transformOrigin: '0 0',
          transition: 'transform 0.75s cubic-bezier(0.4, 0, 0.2, 1)'
        }}>
          {/* Render Province Paths */}
          {provincesList.map(prov => {
            const color = getFillColor(prov.code);
            const isSelected = selectedCode === prov.code;
            const isHighlighted = highlightedCodes && highlightedCodes.includes(prov.code);

            return (
              <path
                key={prov.code}
                className="transition-all duration-500 cursor-pointer"
                d={prov.d}
                fill={color}
                fillOpacity={getOpacity(prov.code)}
                stroke={isSelected ? '#ffffff' : color}
                strokeWidth={getStrokeWidth(prov.code, currentTransform.scale)}
                filter={isSelected ? 'url(#glow)' : (isHighlighted ? 'url(#glow)' : undefined)}
                onClick={() => handleProvinceClick(prov.code)}
                style={{
                  transformOrigin: 'center',
                  outline: 'none',
                  opacity: getOpacity(prov.code),
                  transition: 'opacity 0.5s ease, fill 0.3s ease, stroke-width 0.3s ease'
                }}
              >
                <title>{provinceData[prov.code]?.name || PROVINCE_FULL_NAMES[prov.code] || prov.code}</title>
              </path>
            );
          })}


          {/* Render Province Labels */}
          {labelsList
            .filter(lbl => !isZoomed || lbl.code === selectedCode)
            .map(lbl => {
              const name = provinceData[lbl.code]?.name || PROVINCE_FULL_NAMES[lbl.code] || lbl.code;
              const fontSize = isZoomed ? Math.max(4, (lbl.size * 1.5) / currentTransform.scale) : lbl.size;
              return (
                <text
                  key={lbl.code}
                  x={lbl.x}
                  y={lbl.y}
                  fill="rgba(255,255,255,0.98)"
                  fontSize={fontSize}
                  fontWeight="800"
                  textAnchor="middle"
                  dominantBaseline="central"
                  style={{ 
                    pointerEvents: 'none', 
                    transition: 'all 0.5s ease',
                    textShadow: '0 1px 4px rgba(0,0,0,0.95), 0 0 4px rgba(0,0,0,0.9)',
                    fontFamily: 'system-ui, -apple-system, sans-serif'
                  }}
                >
                  {name}
                </text>
              );
          })}
        </g>
      </svg>
    </div>
  );
}