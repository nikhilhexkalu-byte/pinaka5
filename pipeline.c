// Velora's shared vertex stage and the CPU raster path for browsers without WebGL2.
typedef unsigned int U;
typedef struct{float x,y,z,nx,ny,nz,u,v,r,g,b,t;}Vertex;
typedef struct{float x,y,z,u,v,r,g,b,f,h;}Out;
typedef struct{U *data;int w,h;}Texture;
static Texture tex[128];
static int width,height;
static float focal,eye[3],vp[16],sunx,suny,sunz;
static U *frame,*reflections;
static float storm,clockSec,mirrorPlane[4],reflectionMix;
static int reflecting,rw,rh,night;
// Shared by the hardware and the fallback path. The mirror camera uses the
// tangent plane at the tyres to approximate the adjoining stretch of road.
void atmosphere(float rain,float clock,U*texel,int w,int h,float strength,int mirror,float nx,float ny,float nz,float d,int dusk){
  night=dusk;
  storm=rain;clockSec=clock;reflections=texel;rw=w;rh=h;reflectionMix=strength;
  reflecting=mirror;mirrorPlane[0]=nx;mirrorPlane[1]=ny;mirrorPlane[2]=nz;mirrorPlane[3]=d;
}
static float* depth;
static const float near=.087f;
static float min(float a,float b){return a<b?a:b;}
static float max(float a,float b){return a>b?a:b;}
static float absf(float a){return __builtin_fabsf(a);}
static int low(float a){return (int)__builtin_floorf(a);}
static float sq(float a){return a*a;}
static float sat(float x){return min(max(0,x),1);}
void texture(int id,U*data,int w,int h){tex[id]=(Texture){data,w,h};}
void begin(U*buf,float*d,int w,int h,float f,float*m,float x,float y,float z,int cpu){
  frame=buf;depth=d;width=w;height=h;focal=f;eye[0]=x;eye[1]=y;eye[2]=z;
  for(int i=0;i<16;i++)vp[i]=m[i];
  sunx=-.65f;suny=.51f;sunz=-.56f;
  if(cpu)for(int i=0;i<w*h;i++){d[i]=0;buf[i]=0xff958f80;}
}
// Six views of the surrounding 3D scene, captured from the car before the
// vehicle pass. Faces run +X, -X, +Y, -Y, +Z, -Z with top-left image origins.
static U* probe;
static float clarity;
void reflector(U* pixels,float strength){probe=pixels;clarity=strength;}
static U blend(U a,U b,U w);
static U reflected(float x,float y,float z){
  float X=absf(x),Y=absf(y),Z=absf(z),a,b,d;
  int face;
  if(X>Y&&X>Z){face=x>0?0:1;a=x>0?z:-z;b=y;d=X;}
  else if(Y>Z){face=y>0?2:3;a=x;b=y>0?z:-z;d=Y;}
  else {face=z>0?4:5;a=z>0?-x:x;b=y;d=Z;}
  float u=63.5f+62.49f*a/max(.0001f,d),v=63.5f-62.49f*b/max(.0001f,d);
  int i=(int)u,j=(int)v;
  U *p=probe+(face<<14)+(j<<7)+i;
  U fu=(U)((u-i)*256),fv=(U)((v-j)*256);
  return blend(blend(p[0],p[1],fu),blend(p[128],p[129],fu),fv);
}
// Inputs are in metres. Reflection is computed in world space so it follows the car and camera.
void transform(Vertex*in,Out*out,int n,float*m,float r,float g,float b,float brake,float shade,float nose,float rear,float left,float right,int vehicle){
  for(int i=0;i<n;i++){
    Vertex a=in[i];
    // Crumple panel vertices in car-local space, including trim, lights and glass.
    float wear=0;
    if(nose+rear+left+right>0){
      float x=a.x,y=a.y,z=a.z;
      float side=x<0?left:right;
      float flank=sat((absf(x)-.46f)*2.f);
      float end=sat((absf(z)-1.18f)*.97f);
      float dmg=z<0?nose:rear;
      // Fold the struck corner around a low pressure point. Keep the opposite edge straight.
      float panel=sat((absf(x)-.18f)*1.48f);
      float crease=absf(x*3.25f+y*2.25f+z*.68f+x*y*1.29f+x*x*1.66f);
      float wave=absf(crease-__builtin_floorf(crease)-.5f)*2;
      float pinch=sat(1-sq((absf(x)-.72f)*2.42f)-sq((y-.66f)*1.65f));
      float crush=panel*side*(.24f+.50f*end+.26f*pinch);
      float warp=end*dmg*(.18f+.82f*sat(1.7f*panel*side))+crush*.68f;
      float fold=warp*(.22f+.78f*pinch);
      float spoiler=sat((y-.93f)*4.75f)*end;
      a.z-=z*end*(warp*.081f+fold*.062f);
      a.x-=x*crush*(.046f+.105f*pinch+.028f*wave);
      a.y+=warp*(z<0?.073f:-.048f)+.108f*fold*(wave-.5f);
      a.y-=spoiler*side*sat(absf(x)*1.1f)*.305f;
      a.nx+=fold*(wave-.4f)*1.12f;
      a.ny-=fold*(wave-.39f)*.57f;
      wear=warp*.14f+fold*(.21f+.52f*wave);
      if(a.t==7&&side>.46f&&flank>.31f){a.t=-1;a.r=.16f;a.g=.04f;a.b=.045f;}
    }
    float x=m[0]*a.x+m[4]*a.y+m[8]*a.z+m[12], y=m[1]*a.x+m[5]*a.y+m[9]*a.z+m[13], z=m[2]*a.x+m[6]*a.y+m[10]*a.z+m[14];
    Out o={(vp[0]*x+vp[4]*y+vp[8]*z+vp[12])*focal,-(vp[1]*x+vp[5]*y+vp[9]*z+vp[13])*focal,-(vp[2]*x+vp[6]*y+vp[10]*z+vp[14]),a.u,a.v,a.r,a.g,a.b,0,1};
    if(reflecting&&a.t!=-3)o.h=x*mirrorPlane[0]+y*mirrorPlane[1]+z*mirrorPlane[2]-mirrorPlane[3]-.056f;
    if(a.t>-2.5f) o.f=.60f*sat(sq(max(0,o.z-14)*.00248f)+max(0,o.z-9)*.0021f);
    if(a.t==-5)o.f=.11f+.69f*sat((o.z-100)*.00030f);
    if(a.t==-4){
      float dx=x-eye[0],dz=z-eye[2],dy=eye[1]-y;
      float inv=1/__builtin_sqrtf(dx*dx+dz*dz+dy*dy+.001f);
      float f=sq(sat(1-dy*inv));
      float shine=sat((.213f*dx-.977f*dz+.165f*dy)*inv);
      float w=sq(sq(sq(sq(shine))));
      float shimmer=sq(sq(sq(sq(w))));
      o.r=.12f+.32f*f+.54f*w+.81f*shimmer;
      o.g=.44f+.21f*f+.16f*w+.57f*shimmer;
      o.b=.49f+.23f*f-.11f*w+.18f*shimmer;
      o.u+=brake*.055f;o.v+=brake*.124f;
      o.f=.48f*sat(o.z*.0013f);
    }
    if(a.t<=-9.f&&!reflecting)o.h=sat(-a.t-9.f);
    if(a.t==-6.f||a.t==-7.f){
      o.v-=clockSec*(a.t==-6.f?1.21f:1.66f);
    }
    if(night){
      if(a.t==-5)o.f=.018f+.83f*sat((o.z-90.f)*.00068f);
      if(a.t==-4){o.r*=.29f;o.g*=.35f;o.b*=.52f;}
      if(a.t==-1||a.t==0||a.t<=-9.f){
        float lights=sat((o.r+o.g+o.b-2.88f)*3.f);
        if(a.t<=-9.f)lights=0;
        float foglight=sat(1.f-absf(o.x/focal)/(3.2f+.30f*max(0.f,o.z)))*sat(1.f-absf(o.z-12.f)*.047f);
        float glow=(a.t<=-9.f?.78f:.42f)*foglight;
        o.r*=.43f+.41f*lights+glow;o.g*=.53f+.36f*lights+glow*1.23f;o.b*=.72f+.27f*lights+glow*1.45f;
      }
    }
    if(a.t>=0&&o.z>-.5f){
      float X=m[0]*a.nx+m[4]*a.ny+m[8]*a.nz,Y=m[1]*a.nx+m[5]*a.ny+m[9]*a.nz,Z=m[2]*a.nx+m[6]*a.ny+m[10]*a.nz;
      if(vehicle){
        float il=1/__builtin_sqrtf(X*X+Y*Y+Z*Z+.000001f);
        X*=il;Y*=il;Z*=il;
      }
      float light=max(0,X*sunx+Y*suny+Z*sunz);
      float sky=sat(.5f+.5f*Y);
      float ambient=.51f+.33f*sky;
      if(a.t==0){o.r*=ambient+.51f*light;o.g*=ambient+.38f*light;o.b*=ambient+.12f+.17f*light;}
      else if(a.t==7){o.r*=1.21f;o.g+=brake*.56f;o.b+=brake*.32f;}
      else if(a.t==8){o.r*=r;o.g*=g;o.b*=b;}
      else {
        float dx=eye[0]-x,dy=eye[1]-y,dz=eye[2]-z;
        float inv=1/__builtin_sqrtf(sq(dx)+sq(dy)+sq(dz)+.000001f);dx*=inv;dy*=inv;dz*=inv;
        float d=dx*X+dy*Y+dz*Z;
        float rx=2*d*X-dx,ry=2*d*Y-dy,rz=2*d*Z-dz;
        float glint=sat(rx*sunx+ry*suny+rz*sunz),f=sq(sq(1-sat(absf(d))));
        float shine=sq(sq(sq(sq(sq(sq(glint))))));
        float band=ry+.045f*rx+.052f*rz+.04f*rx*rz;
        float horizon=sat((band-.04f)*16);
        float clouds=sat(1-absf(band-.265f)*8)*.29f+sat(1-absf(band-.58f)*19)*.15f;
        float env=.065f+.07f*sky+.055f*rx+.08f*sat(1-absf(ry+.24f)*30)+horizon*(.85f-.46f*ry+clouds);
        float warm=sat(.5f-.5f*rx-.18f*rz),base=.32f+.55f*sky+.4f*light;
        float ref=(.225f+.73f*f),spec=.14f*sq(sq(glint))+shine*1.2f;
        if(a.t==1){o.r*=r;o.g*=g;o.b*=b;}
        if(a.t==2){ref=.43f+.4f*f;base=.15f;}
        if(a.t==3){ref=.86f;base=.16f;}
        if(a.t==5){ref=.18f+.5f*f;base=.5f;}
        float rr=env*ref,br=spec+rr;
        if(shade<.94f){
          float slot=absf(z*.0833f-low(z*.0833f)-.5f);
          float lamp=sat(1-absf(ry-.48f)*4.f)*sat(.3f+slot*1.5f);
          o.r+=lamp*.76f;o.g+=lamp*.47f;o.b+=lamp*.21f;
        }
        if(!night&&(a.t==1||a.t==2)&&tex[127].data){
          float angle=rx/(absf(rx)+absf(rz)+.0001f);
          if(rz>0)angle=(rx<0?-2.f:2.f)-angle;
          float u=absf(.516f+angle*.5f);
          if(u>1)u=2-u;
          float v=.76f-.98f*ry;
          if(v<0)v=-v;
          U skycol=tex[127].data[(int)(sat(u)*511)+(int)(sat(v)*255)*512];
          float str=ref*(a.t==2?.92f:.68f)*sat(ry*5+.1f);
          br*=1.f-.63f*str;
          float mask=sat((ry-.052f-.076f*rx-.036f*rz)*9);
          float reel=str*mask*sat((shade-.44f)*2.f);
          o.r+=reel*(skycol&255)*.00392f;
          o.g+=reel*((skycol>>8)&255)*.00392f;
          o.b+=reel*((skycol>>16)&255)*.00392f;
          if(a.t==2)base=.68f;
          float forest=sat((rx-.06f)*3)*sat((.59f-ry)*4)*sat((ry+.24f)*7);
          if(forest>0){
            float cliff=.56f+absf(rx*2+rz*1.6f-low(rx*2+rz*1.6f)-.5f)*.38f;
            br*=1-.71f*forest;rr*=1-.67f*forest;
            base*=1-forest*(1-cliff);
          }
          if(a.t==1)base*=.90f;
          br*=.77f;
          rr*=.74f;
        }
        float lacquer=(a.t==1||a.t==2);
        if(lacquer){
          // Rock and tree silhouettes break up the sky line on dark glass.
          float dist=rx*7.42f+rz*3.94f+z*.024f;
          float ridge=.10f+.18f*absf(dist-low(dist)-.5f);
          float canopy=sat(1-absf(ry-ridge)*5.8f);
          float glass=(a.t==2);
          float clear=sat(.86f-absf(ry-.3f)*.8f);
          float rim=sq(sq(sat(.82f-absf(ry-.24f)*3.5f)));
          float key=.06f+.36f*sky+.27f*light+.22f*clear;
          float flick=z*(1.f/32.f)+rz*sat(1.f-ry)*.47f;
          float pole=sat(1-absf(flick-low(flick)-.63f)*13);
          float bulb=sq(pole)*sat((ry-.23f)*2.f);
          float sheen=sat(1-absf(ry-.58f-.19f*rz)*12.f)*sat(rx*.79f+.48f);
          if(!night){
            float shadeK=1.f-.43f*canopy;
            br*=shadeK;rr*=shadeK;
            if(!glass)base*=.82f+.28f*key;
            else base*=.7f;
            float spark=(.11f*sheen+.13f*bulb+.125f*rim+.035f*f)*sat((shade-.38f)*2.f);
            br+=spark;rr+=spark*.83f;
          }else if(tex[126].data&&tex[125].data){
            // Intersect the reflection ray with the line of windows on each bank.
            float u=rx/(absf(rx)+absf(rz)+.0001f);
            if(rz>0)u=(rx<0?-2.f:2.f)-u;
            float pos=.5f+u*.248f;
            float t=1.f/(absf(rx)+.24f);
            float run=(z+rz*18.f*t)*.0066f;
            float stretch=1.f-sat(absf(ry)*1.3f);
            float q=absf(ry)*t;
            float bright=sat((ry+.14f)*3.9f);
            float mixsky=sat((q-.65f)*2.65f);
            U skyline=tex[125].data[(int)((run-low(run))*511)+(int)(sat(1-q)*255)*512];
            U skyPixel=tex[126].data[(int)(sat(pos)*511)+(int)(sat(.63f-.94f*ry)*255)*512];
            float strength=(glass?.68f:.31f)+.56f*f;
            float buildings=(1-mixsky)*bright*strength*.00413f;
            float cloud=(.32f+.68f*mixsky)*strength*bright*.0041f;
            float lightbar=.58f*bulb+.041f*stretch+.26f*sheen;
            float trim=sat(1.f-absf(ry-.02f-.071f*rz)*24.f);
            float amber=trim*stretch*sat(.74f-.49f*rx);
            float S=(glass?.33f:.43f+.42f*key)*(.72f+.28f*sky);
            o.r=(o.r*S+cloud*(skyPixel&255)+buildings*(skyline&255)+lightbar*.64f+.64f*amber);
            o.g=(o.g*S+cloud*((skyPixel>>8)&255)+buildings*((skyline>>8)&255)+lightbar*.84f+.246f*amber);
            o.b=(o.b*S+cloud*((skyPixel>>16)&255)+buildings*((skyline>>16)&255)+lightbar*1.17f+.14f*amber);
            o.r+=f*.14f;o.g+=f*.22f;o.b+=f*.34f;
            base=1.f;br=rr=spec=0;f=0;sky=0;
          }
        }
        o.r=(o.r*base+br*(.66f+.57f*warm)+.05f*f)*shade;
        o.g=(o.g*base+br*(.86f+.09f*warm))*shade;
        o.b=(o.b*base+rr*(1.17f-.51f*warm)+spec*.52f+.034f*sky)*shade;
        if(vehicle&&(a.t==1||a.t==2||a.t==3||a.t==5)){
          // Two reflection lobes: a broad layer under a narrower dielectric
          // clear coat. Grazing highlights stay neutral over saturated paints.
          float glass=a.t==2,chrome=a.t==3,carbon=a.t==5;
          float face=sat(absf(d));
          float edge=sq(sq(1-face));
          float coat=.045f+.75f*edge;
          float up=sat(.5f+.5f*Y);
          float ao=.58f+.42f*sat((a.y-.11f)*1.88f);
          float stripe=sq(sat(1.f-absf(ry-.414f+.124f*rx+.086f*rz)*14.f));
          float strip=sq(sat(1.f-absf(ry+.22f+.098f*rz)*38.f));
          float crisp=sq(shine)+.17f*shine;
          float haze=sat(.5f+.5f*rx-.25f*rz);
          float key=.15f+.72f*up+.25f*light+.19f*sq(sq(glint))+.05f*sky;
          float lift=.061f*(1.f-face)+.061f*sat(Y);
          float bounce=.10f*strip+.18f*stripe+.36f*sq(sat(1.f-absf(ry-.82f)*18.f));
          float specular=(.26f+coat)*bounce+crisp*.86f;
          float ct=1;
          if(carbon){specular*=.54f;ct=.62f;}
          if(chrome)ct=.97f;
          if(glass)ct=.87f;
          float dr=night?.28f:1.f;
          float gl=(specular+lift*.3f)*dr*shade;
          float R=o.r,G=o.g,B=o.b;
          float rough=.12f+.07f*haze;
          if(clarity>.001f&&probe){
            U pix=reflected(rx,ry,rz);
            float er=(pix&255)*.003922f,eg=((pix>>8)&255)*.003922f,eb=((pix>>16)&255)*.003922f;
            float s=glass?.44f+.46f*edge:chrome?.86f:carbon?.118f+.27f*edge:.146f+.56f*edge+.045f*storm;
            float baseLayer=glass?.41f:chrome?.18f:carbon?.54f:1.f;
            float envLight=.41f+.59f*sat(.24f*er+.62f*eg+.14f*eb);
            float diffuse=(1.f-.74f*s)*key*(.686f+.49f*envLight)*baseLayer*ao*shade;
            float gloss=s*(.64f+.42f*envLight)*shade;
            float strength=clarity*(glass?.89f:chrome?.79f:.68f);
            float nr=a.r*diffuse*(a.t==1?r:1.f)+er*gloss;
            float ng=a.g*diffuse*(a.t==1?g:1.f)+eg*gloss;
            float nb=a.b*diffuse*(a.t==1?b:1.f)+eb*gloss+.018f*up;
            R+=strength*(nr-R);G+=strength*(ng-G);B+=strength*(nb-B);
          }
          float roll=(.88f+.12f*ao)*(.94f+.06f*ct);
          o.r=R*roll+gl*(1.03f-rough*.36f);
          o.g=G*roll+gl;
          o.b=B*roll+gl*(.99f+rough*.16f);
        }
      }
    }
    if(wear>0){
      float fade=1-sat(wear*.69f);
      o.r*=fade;o.g*=fade;o.b*=fade;
    }
    if(storm>.001f){
      float z=sat((o.z-8.f)*.0058f);
      float light=sat((o.r+o.g+o.b-2.34f)*1.68f);
      if(a.t==-3.f){
        // Leave some structure in the clouds as the sun is obscured.
        o.r*=1.f-.59f*storm;o.g*=1.f-.41f*storm;o.b*=1.f-.16f*storm;
        o.f=(night?.31f:.49f)*storm;
      }else{
        float wash=storm*(1-light*.56f);
        if(a.t==7||a.t==-8.f||a.t==-6.f||a.t==-7.f)wash*=.21f;
        o.r*=1.f-.42f*wash;o.g*=1.f-.23f*wash;o.b*=1.f-.035f*wash;
        if(a.t==-5.f||a.t==-4.f)o.f+=storm*(1-o.f)*(.45f+.35f*z);
        else o.f+=storm*(1-o.f)*z*.85f;
      }
    }
    out[i]=o;
  }
}
static Out mix(Out a,Out b,float q){
  Out r;for(int k=0;k<10;k++)((float*)&r)[k]=((float*)&a)[k]+q*(((float*)&b)[k]-((float*)&a)[k]);return r;
}
static Out project(Out a){
  float z=1/a.z;
  a.x=width*.5f+a.x*z;a.y=height*.5f+a.y*z;a.u*=z;a.v*=z;a.z=z;return a;
}
static U rgba(float r,float g,float b){
  return 0xff000000u|(U)(sat(r)*255+.5f)|((U)(sat(g)*255+.5f)<<8)|((U)(sat(b)*255+.5f)<<16);
}
static U blend(U a,U b,U w){
  const U rb=0xff00ff;
  return (((a&rb)*(256-w)+(b&rb)*w)>>8&rb)|((((a>>8&rb)*(256-w)+(b>>8&rb)*w))&0xff00ff00);
}
static void draw(Out A,Out B,Out C,int id,int mode){
  Out a=project(A),b=project(B),c=project(C);
  if(max(a.x,max(b.x,c.x))<=0||min(a.x,min(b.x,c.x))>=width||max(a.y,max(b.y,c.y))<=0||min(a.y,min(b.y,c.y))>=height)return;
  if(b.y<a.y){Out temp=b;b=a;a=temp;}
  if(c.y<a.y){Out temp=c;c=a;a=temp;}
  if(c.y<b.y){Out temp=c;c=b;b=temp;}
  float dy=c.y-a.y;if(dy<.001f)return;
  float inv=1/dy,delta=(b.y-a.y)*inv;
  Out mid=mix(a,c,delta);
  float span=b.x-mid.x;if(absf(span)<.001f)return;
  float invspan=1/span;
  Out step;for(int k=2;k<10;k++)((float*)&step)[k]=(((float*)&b)[k]-((float*)&mid)[k])*invspan;
  Texture t=tex[id];U *p=t.data;int w=t.w,h=t.h;
  float area=absf(span*dy),u=b.u/b.z-a.u/a.z,v=b.v/b.z-a.v/a.z;
  float scale=absf(u*(c.v/c.z-a.v/a.z)-v*(c.u/c.z-a.u/a.z))*w*h;
  if(id&&mode!=2)while(scale>area*4.8f&&w>2&&h>2){p+=w*h;w>>=1;h>>=1;scale*=.25f;}
  int end=min(height,low(c.y+.5f));
  float itop=1/max(.00001f,b.y-a.y),ibot=1/max(.00001f,c.y-b.y);
  for(int y=max(0,low(a.y+.5f));y<end;y++){
    float row=y+.5f; Out base=mix(a,c,(row-a.y)*inv);
    float edge=row<b.y?a.x+(b.x-a.x)*(row-a.y)*itop:b.x+(c.x-b.x)*(row-b.y)*ibot;
    int start=max(0,low(min(edge,base.x)+.5f)),last=min(width,low(max(edge,base.x)+.5f));
    int i=y*width+start;
    for(int x=start;x<last;x++,i++){
      float q=x+.5f-base.x,z=base.z+step.z*q;
      if(depth[i]>=z||z<=0)continue;
      float clip=base.h+step.h*q;
      if(reflecting&&clip<0)continue;
      float r=base.r+step.r*q,g=base.g+step.g*q,b2=base.b+step.b*q;
      U alpha=255;
      if(id){
        float iz=1/z;
        float tx=(base.u+step.u*q)*iz*w-.5f,ty=(base.v+step.v*q)*iz*h-.5f;
        int l=low(tx),j=low(ty),l0=l&(w-1),l1=(l+1)&(w-1),j0=(j&(h-1))*w,j1=((j+1)&(h-1))*w;
        U fx=(tx-l)*256,fy=(ty-j)*256;
        U col=blend(blend(p[j0+l0],p[j0+l1],fx),blend(p[j1+l0],p[j1+l1],fx),fy);
        alpha=col>>24;
        if(mode==3&&reflectionMix>0.f&&!reflecting){
          float pool=alpha*(1.f/255.f);
          // Surface micro-height scatters the mirrored image. Smoother puddles
          // retain the silhouettes of cars and the streak of each lamp.
          float rough=((float)(col&255)-81.f)*.00155f*(1.15f-pool);
          int cx=low(min(rw-1,max(0,(x/(float)width+rough*.21f)*rw)));
          int cy=low(min(rh-1,max(0,(y/(float)height+rough)*rh)));
          U rgb=reflections[cy*rw+cx];
          U off=reflections[(int)min(rh-1,cy+1)*rw+cx];
          U sm=blend(rgb,off,85);
          float a=reflectionMix*sat(clip)*(.25f+.49f*pool+.1f*sat(1-z*5));
          float fade=1-.34f*sat(clip);
          r=r*((col&255)*(1/255.f))*fade*(1-a)+a*(sm&255)*.00422f;
          g=g*(((col>>8)&255)*(1/255.f))*fade*(1-a)+a*((sm>>8)&255)*.00422f;
          b2=b2*(((col>>16)&255)*(1/255.f))*fade*(1-a)+a*((sm>>16)&255)*.00422f;
          col=0xffffffffu;
        }
        if(mode==1&&alpha<107)continue;
        r*=((col&255)*(1/255.f));g*=(((col>>8)&255)*(1/255.f));b2*=(((col>>16)&255)*(1/255.f));
      }
      float fog=base.f+step.f*q;
      if(mode==4){
        float grey=.24f*r+.64f*g+.12f*b2,mix=sat(2.86f*fog);
        r+=(.79f*grey-r)*mix;g+=(.94f*grey-g)*mix;b2+=(1.16f*grey-b2)*mix;
      }
      U final=night?rgba(r+(.186f-r)*fog,g+(.21f-g)*fog,b2+(.31f-b2)*fog):rgba(r+(.58f-r)*fog,g+(.635f-g)*fog,b2+(.701f-b2)*fog);
      if(mode==2){frame[i]=blend(frame[i],final,alpha);continue;}
      frame[i]=final;depth[i]=z;
    }
  }
}
void raster(Out*v,U*idx,int count,int id,int mode){
  for(int i=0;i<count;i+=3){
    Out a=v[idx[i]],b=v[idx[i+1]],c=v[idx[i+2]];
    if(a.z>=near&&b.z>=near&&c.z>=near){draw(a,b,c,id,mode);continue;}
    if(a.z<near&&b.z<near&&c.z<near)continue;
    Out pts[4]={a,b,c,a},clip[5];int n=0;
    for(int j=0;j<3;j++){
      Out v0=pts[j],v1=pts[j+1];
      if(v0.z>=near)clip[n++]=v0;
      if((v0.z>=near)!=(v1.z>=near)){clip[n]=mix(v0,v1,(near-v0.z)/(v1.z-v0.z));clip[n++].z=near;}
    }
    draw(clip[0],clip[1],clip[2],id,mode);
    if(n==4)draw(clip[0],clip[2],clip[3],id,mode);
  }
}
