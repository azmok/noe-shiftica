// 10 x 9 atlas, 20 Hz. Compile with g++ -O3 gpt-dye.cpp -o dye
// ./dye > dye.pgm && convert dye.pgm -quality 94 dye.webp
#include <cstdio>
#include <algorithm>
#include <cmath>
using namespace std;
constexpr int W=144,H=216,N=W*H;
using Grid=float[N];
Grid u,v,c,U,V,C,P,Q,D;
unsigned char atlas[90*N];
#define cells for(int y=1;y<H-1;y++)for(int x=1,i=y*W+1;x<W-1;x++,i++)
float sample(Grid f,float x,float y){
 x=clamp(x,0.f,W-1.001f);y=clamp(y,0.f,H-1.001f);int i=int(y)*W+int(x);
 x-=int(x);y-=int(y);return (1-y)*((1-x)*f[i]+x*f[i+1])+y*((1-x)*f[i+W]+x*f[i+W+1]);
}
int main(){
 for(int k=0;k<360;k++){
 float t=k/80.f;
 cells{
 float X=x-(34+16*sin(8*t)),Y=y-199;
 float jet=expf(-X*X/30-Y*Y/165)*clamp((t-.42f)*6,0.f,1.f)*clamp((3.32f-t)*2,0.f,1.f);
 v[i]-=.68f*jet+.002f*c[i];u[i]+=(.24f+.35f*sin(10*t))*jet;
 c[i]=min(1.f,c[i]+jet*.41f*(.51f+.49f*sin(14*t)));
 float dx=x-u[i],dy=y-v[i];
 U[i]=.995*sample(u,dx,dy);V[i]=.995*sample(v,dx,dy);C[i]=.997*sample(c,dx,dy);
 }
 cells{D[i]=.5*(U[i+1]-U[i-1]+V[i+W]-V[i-W]);P[i]=0;}
 for(int n=0;n<24;n++){cells{Q[i]=(P[i-1]+P[i+1]+P[i-W]+P[i+W]-D[i])*.25;}swap(P,Q);}
 cells{u[i]=U[i]-.5*(P[i+1]-P[i-1]);v[i]=V[i]-.5*(P[i+W]-P[i-W]);c[i]=C[i];}
 if(k%4==0){int j=k/4;cells{atlas[(y+j/10*H)*W*10+j%10*W+x]=255*sqrt(c[i]);}}
 }
 printf("P5\n%d %d\n255\n",W*10,H*9);fwrite(atlas,1,sizeof atlas,stdout);
}
