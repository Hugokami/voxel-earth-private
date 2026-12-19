import * as T from 'three';

// Direct output follows the same ACES/sRGB path as standard materials;
// intermediate HDR buffers remain linear for the compositor.
export const OUTDOOR_COLOR_OUTPUT = '#include <tonemapping_fragment>\n      #include <colorspace_fragment>';

const WIDTH=128, HEIGHT=64;
const ZENITH=[.22,.33,.48], SKYLINE=[.51,.58,.66];
const NADIR=[.12,.10,.085], GROUND_EDGE=[.28,.24,.20];
const WARM_BANK=[.15,.105,.068];
const blend=(a,b,t)=>a+(b-a)*t;

export function makeOutdoorReflectionTexture(){
  const pixels=new Uint8Array(WIDTH*HEIGHT*4);
  for(let y=0;y<HEIGHT;y++){
    const elevation=Math.sin(Math.PI*((y+.5)/HEIGHT-.5));
    const sky=T.MathUtils.smoothstep(elevation,-.11,.07);
    const upper=T.MathUtils.smoothstep(elevation,0,.9);
    const lower=T.MathUtils.smoothstep(-elevation,0,.9);
    const bank=T.MathUtils.smoothstep(elevation,0,.34)*(1-T.MathUtils.smoothstep(elevation,.51,.87));
    for(let x=0;x<WIDTH;x++){
      const azimuth=2*Math.PI*(x+.5)/WIDTH;
      const glow=bank*(.5+.5*Math.cos(azimuth-2.0))**3;
      const i=(y*WIDTH+x)*4;
      for(let c=0;c<3;c++){
        const ground=blend(GROUND_EDGE[c],NADIR[c],lower);
        const openAir=blend(SKYLINE[c],ZENITH[c],upper)+WARM_BANK[c]*glow;
        pixels[i+c]=Math.round(blend(ground,openAir,sky)*255);
      }
      pixels[i+3]=255;
    }
  }
  const texture=new T.DataTexture(pixels,WIDTH,HEIGHT,T.RGBAFormat,T.UnsignedByteType);
  texture.mapping=T.EquirectangularReflectionMapping;
  texture.colorSpace=T.LinearSRGBColorSpace;
  texture.magFilter=texture.minFilter=T.LinearFilter;
  texture.wrapS=T.RepeatWrapping;
  texture.needsUpdate=true;
  return texture;
}

export function bakeOutdoorReflections(renderer){
  // Broad low-frequency reflections need 32px cube faces, not the 256px
  // studio capture. No environment-map download or in-frame updates.
  const source=makeOutdoorReflectionTexture();
  const generator=new T.PMREMGenerator(renderer);
  try{
    return generator.fromEquirectangular(source);
  }finally{
    source.dispose();
    generator.dispose();
  }
}
