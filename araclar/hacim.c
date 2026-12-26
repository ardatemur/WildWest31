#include <stdio.h>
#include <stdlib.h>
#include <math.h>
typedef struct{float a[6];}B;int n;B*b;
static int hit(float x,float y,float z,float dx,float dy,float dz,float mx,B**c,int m){float ix=1/dx,iy=1/dy,iz=1/dz;for(int i=0;i<m;i++){float*q=c[i]->a;float t0=(q[0]-x)*ix,t1=(q[3]-x)*ix;if(t0>t1){float t=t0;t0=t1;t1=t;}float u=(q[1]-y)*iy,v=(q[4]-y)*iy;if(u>v){float t=u;u=v;v=t;}if(u>t0)t0=u;if(v<t1)t1=v;u=(q[2]-z)*iz;v=(q[5]-z)*iz;if(u>v){float t=u;u=v;v=t;}if(u>t0)t0=u;if(v<t1)t1=v;if(t0<t1&&t1>0&&t0<mx)return 1;}return 0;}
int main(){scanf("%d",&n);b=malloc(n*sizeof(B));for(int i=0;i<n;i++)for(int k=0;k<6;k++)scanf("%f",&b[i].a[k]);
int X=180,Y=30,Z=132;unsigned char*o=calloc(X*Y*Z,1);float D[40][3];for(int i=0;i<40;i++){float t=(i+.5f)/40,p=i*2.3999632f,y=.06f+.92f*sqrtf(t),r=sqrtf(1-y*y);D[i][0]=cosf(p)*r+1e-5f;D[i][1]=y;D[i][2]=sinf(p)*r+1e-5f;}
#pragma omp parallel for schedule(dynamic)
for(int k=0;k<Z;k++){B**c=malloc(n*sizeof(B*));for(int i=0;i<X;i+=6){float x0=-45+i*.5f,z=-33+(k+.5f)*.5f;int m=0;for(int q=0;q<n;q++){float*a=b[q].a;if(a[3]>x0-11&&a[0]<x0+14&&a[5]>z-11&&a[2]<z+11&&a[4]-a[1]>.12f)c[m++]=&b[q];}
for(int ii=i;ii<i+6&&ii<X;ii++)for(int j=0;j<Y;j++){float x=-45+(ii+.5f)*.5f,y=-.25f+(j+.5f)*.5f;int in=0;for(int q=0;q<m;q++){float*a=c[q]->a;if(x>a[0]&&x<a[3]&&y>a[1]&&y<a[4]&&z>a[2]&&z<a[5]){in=1;break;}}if(in){o[k*X*Y+j*X+ii]=0;continue;}float s=0,w=0;for(int d=0;d<40;d++){w+=1;if(!hit(x,y,z,D[d][0],D[d][1],D[d][2],10.5f,c,m))s+=1;}int v=1+254*s/w;o[k*X*Y+j*X+ii]=v<1?1:v>255?255:v;}}free(c);}
// kati hucreleri komsulardan doldur (duvar sizintisini azaltir)
for(int it=0;it<3;it++){unsigned char*p=malloc(X*Y*Z);for(int i=0;i<X*Y*Z;i++)p[i]=o[i];for(int k=1;k<Z-1;k++)for(int j=0;j<Y;j++)for(int i=1;i<X-1;i++){int q=k*X*Y+j*X+i;if(p[q])continue;int s=0,c=0,N[6]={q-1,q+1,q-X*Y,q+X*Y,j?q-X:q,j<Y-1?q+X:q};for(int e=0;e<6;e++)if(p[N[e]]){s+=p[N[e]];c++;}if(c)o[q]=s/c;}free(p);}
for(int i=0;i<X*Y*Z;i++)o[i]=o[i]?(o[i]&0xF8)|4:20;fwrite(o,1,X*Y*Z,stdout);}
