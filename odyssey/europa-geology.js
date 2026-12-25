import * as THREE from 'three'

const { smoothstep: smooth, lerp: mix } = THREE.MathUtils

// In local metres, north is -z. The flight plan and the newest band share
// this axis. Keep its centre free from the older, oblique compression belts.
export function riftAxis(north) {
  const s = 85 - north
  return 0.15 * s + 15 * Math.sin(s / 70)
}

// A raised lip on either side of a narrow, dark trough. The two older
// systems have different strikes and wavelengths and cut one another.
function belt(d, w) {
  return Math.max(0, 1 - Math.abs(d / w - 1) * 0.83) - 0.89 * (1 - smooth(d, 0, w * 0.7))
}
function spacing(u, period) {
  return Math.abs(u - period * Math.round(u / period))
}

export function europaRifts(x, z, n, coarse) {
  const north = -z
  const flexure = n(63),
    swell = n(27),
    rib = n(10),
    grit = coarse ? 0 : n(4)
  const corrugation = 6 * rib + 2.8 * grit
  const across = x - riftAxis(north)
  const distance = Math.abs(across)
  const flank = smooth(distance, 19, 82)
  const lateral = north - 205 - 0.39 * across + 10 * Math.sin(across / 43)
  const fault = spacing(lateral + 8 * swell + corrugation, 160)
  const split = smooth(fault, 3, 25)
  const joint = spacing(0.77 * x + 0.53 * north + 42 * flexure + corrugation, 123)
  const plain =
    9 * flexure +
    4 * swell +
    2 * rib +
    grit +
    belt(fault, 16 + 9 * swell) * (14 + 10 * flexure) +
    belt(joint, 12 + 6 * rib) * (8 + 9 * swell) * split
  if (flank === 1) return plain

  // En échelon blocks along both scarps. The long inner facets are broken
  // by narrow notches and serrated crests. Each broken block is part of
  // the height field, including where the cross-cutting troughs breach it.
  const side = Math.sign(across)
  const width = 15.5 + 3.7 * Math.sin(north * 0.048 + side * 1.8) + 7 * swell
  const notch = spacing(north + 0.61 * across + 13 * flexure + 3 * rib, 21)
  const splinter = smooth(notch, 0, 4.6)
  const margin = distance - Math.max(11.5, width + corrugation - splinter * 2)
  const bench = smooth(margin, -3, 5)
  const wall = smooth(margin, 3, 12 + 5 * rib)
  const ridge = Math.max(0, 1 - Math.abs(margin - 17 - 10 * swell) / 21)
  const crag = 1 - Math.abs(2 * rib)
  const crest = 17 + 19 * swell + crag * 13 + 6 * grit
  const slab = (20 + 14 * flexure + 8 * rib + 8 * splinter) * wall
  const scarp = slab + ridge * crest * wall - 10 * (1 - splinter) * bench * ridge
  const trench = -20 + 5 * flexure + 1.7 * swell + 0.7 * rib + 0.35 * grit
  const relief = trench + bench * (7 + 4 * rib + 3 * grit) + scarp * (0.09 + 0.91 * split)
  return mix(relief, plain, flank)
}

// In the spare channel of Europa's grit tile, inscribe connected brittle
// fractures. Wrapped edges and mip filtering preserve the hairlines on
// distant cliffs without an extra texture or a per-fragment noise loop.
export function inscribeIce(texture) {
  const { data, width } = texture.image
  let state = 812
  const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  function crack(x, z, theta, length, weight) {
    while (length > 0) {
      theta += (random() - 0.5) * 0.62
      const dx = Math.cos(theta),
        dz = Math.sin(theta)
      const span = Math.min(6 + random() * 21, length)
      for (let i = 0; i < span; i++) {
        for (let j = -2; j <= 2; j++) {
          const u = Math.round(x + j * dz) & (width - 1)
          const v = Math.round(z - j * dx) & (width - 1)
          const k = (v * width + u) * 4 + 3
          data[k] = Math.min(data[k], 255 * (1 - weight / (1 + j * j * 2)))
        }
        x += dx
        z += dz
      }
      if (weight > 0.65 && random() < 0.26)
        crack(x, z, theta + (random() > 0.5 ? 1 : -1), random() * 69, 0.58)
      length -= span
    }
  }
  for (let i = 0; i < 53; i++)
    crack(random() * width, random() * width, random() * Math.PI, 53 + random() * 147, 0.48 + random() * 0.52)
}

export const europaIce = /* glsl */ `
{
  vec3 viewIce=normalize(cameraPosition-wp);
  vec3 facet=normalize(n);
  vec3 face=normalize(cross(dFdx(wp),dFdy(wp)));
  float sideIce=smoothstep(.05,.56,cliff);
  vec3 crystal=normalize(mix(facet,face,.37*sideIce)+.17*bump);
  float grazing=1.-abs(dot(viewIce,crystal));
  vec2 cleftUV=wp.xz+vec2(.65,-.79)*wp.y;
  float pocket=texture2D(grit,cleftUV*.00024+.017).r;
  float depthIce=1.-smoothstep(-19.,8.,wp.y+3.*field);
  float crystalLight=.5+.5*weather.y;
  float backIce=max(0.,dot(-sun,crystal));
  float dayIce=max(0.,dot(sun,crystal));
  float dust=clamp(.58*field+.32*rock.r+.21*detail.r+.1*grain.b,0.,1.);
  float lid=smoothstep(.15,.94,dust-.34*sideIce-.44*depthIce+.22*(pocket-.5));
  vec3 blue=mix(vec3(.002,.019,.069),vec3(.071,.52,.71),dust*(.57+.66*pocket));
  vec3 snow=mix(vec3(.45,.72,.93),vec3(1.,.95,.88),lid);
  vec3 alb=mix(blue,snow,lid);
  float deltaIce=wp.z+85.;
  float drift=wp.x-.15*deltaIce-15.*sin(deltaIce/70.);
  float faultIce=-wp.z-205.-.39*drift+10.*sin(drift/43.);
  float skew=.77*wp.x-.53*wp.z;
  float warpIce=3.*(field-.5)+1.16*(rock.r-.5)+.36*(detail.r-.5);
  float seamIce=abs(drift+warpIce);
  float fractureIce=abs(fract((faultIce+warpIce)/160.+.5)-.5)*160.;
  float narrow=abs(fract((skew+warpIce)/123.+.5)-.5)*123.;
  float branch=abs(seamIce-1.2-6.4*pocket-1.7*sin(wp.z*.21+wp.x*.17));
  float bandIce=min(min(fractureIce,narrow*1.8),branch);
  float floorVein=(1.-smoothstep(.07,.58+1.5*rock.r,bandIce))+.45*(1.-smoothstep(1.2,4.6,bandIce));
  float layer=wp.y+.31*wp.z-.29*wp.x+warpIce*.74+6.*sin(wp.z*.074+wp.x*.063)+9.*pocket;
  layer+=3.2*sin(wp.y*.107+wp.x*.116)+1.7*sin(wp.z*.18+wp.y*.081);
  float oxide=abs(fract(layer*.056)-.5)*17.85;
  float stripeIce=(1.-smoothstep(.04,.17+rock.r*1.37,oxide))+.36*(1.-smoothstep(.55,3.,oxide));
  stripeIce*=smoothstep(.35,.74,pocket-.18*rock.b);
  float salts=mix(floorVein,stripeIce,sideIce)*smoothstep(.46,.76,dust+.14*rock.b+.33*(field-.5));
  vec3 rust=mix(vec3(.21,.027,.015),vec3(.91,.31,.115),dust);
  float hair=1.-texture2D(grit,cleftUV*.046+.0012*detail.rb).a;
  float shear=1.-texture2D(grit,(wp.zx+vec2(.18,.41)*wp.y)*vec2(.009,.015)).a;
  float cracks=clamp(1.83*hair+1.28*shear,0.,1.);
  alb=mix(alb,rust,clamp(1.26*salts,0.,1.));
  vec3 fillIce=vec3(.11,.17,.32)*(.67+.33*crystal.y)+vec3(.046,.17,.25)*backIce;
  vec3 day=vec3(1.,.91,.79)*(1.14+.75*weather.y)*dayIce*shadow;
  color=alb*(fillIce+day)*(.56+.38*dust+.25*grain.r)*tone*crystalLight;
  color+=vec3(.22,.037,.012)*salts*crystalLight;
  float flare=grazing*grazing;
  float passIce=(.15+.85*sideIce)*(.11+.75*backIce)*(.25+1.1*rock.r);
  color+=vec3(.006,.124,.214)*(passIce+flare*.42)*crystalLight*(1.-min(1.,salts));
  color*=.58+.42*shadow;
  color*=.73+.44*pocket+.28*rock.r;
  color*=1.-.45*depthIce*sideIce;
  color=mix(color,vec3(.008,.034,.08),.7*cracks);
  color+=vec3(.31,.82,1.)*cracks*cracks*(.19+.37*flare+.42*depthIce)*crystalLight;
  color+=vec3(.025,.45,.65)*(1.-smoothstep(.01,.17+.95*rock.r,seamIce))*depthIce;
  color=color/(1.+.57*color);
}
`
