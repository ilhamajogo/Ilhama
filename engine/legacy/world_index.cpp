// Read-only offline structural coordinate index for a local OTBM file.
#include <algorithm>
#include <cstdint>
#include <fstream>
#include <filesystem>
#include <iostream>
#include <iterator>
#include <map>
#include <stdexcept>
#include <string>
#include <vector>
using namespace std;
using Bytes=vector<unsigned char>;
struct Node{unsigned t;Bytes p;bool done=false;};
unsigned u16(const Bytes&p,size_t i){if(i+2>p.size())throw runtime_error("short u16");return p[i]|(p[i+1]<<8);}
uint32_t u32(const Bytes&p,size_t i){if(i+4>p.size())throw runtime_error("short u32");return uint32_t(p[i])|(uint32_t(p[i+1])<<8)|(uint32_t(p[i+2])<<16)|(uint32_t(p[i+3])<<24);}
uint64_t key(unsigned x,unsigned y,unsigned z){if(x>65535||y>65535||z>15)throw runtime_error("position out of bounds");return (uint64_t(z)<<32)|(uint64_t(y)<<16)|x;}
int main(int argc,char**argv){try{
 if(argc!=3)throw runtime_error("usage: index map.otbm output_prefix");
 ifstream f(argv[1],ios::binary|ios::ate);if(!f||f.tellg()<8||f.tellg()>500000000)throw runtime_error("bad file size");f.seekg(0);Bytes d((istreambuf_iterator<char>(f)),{});
 if(string(d.begin(),d.begin()+4)!="OTBM"&&u32(d,0)!=0)throw runtime_error("bad signature");
 vector<uint64_t> tiles,teleports;vector<pair<unsigned,uint64_t>> towns;map<unsigned,uint64_t> houses;vector<Node> st;unsigned ax=0,ay=0,az=0,roots=0;bool area=false,tile=false;
 auto flush=[&](){auto& n=st.back();if(n.done)return;n.done=true;auto&p=n.p;
  if(st.size()==1){if(p.size()!=16||u32(p,0)!=1||u32(p,8)!=2||u32(p,12)!=7)throw runtime_error("not original legacy format");}
  else if(n.t==4){if(p.size()!=5)throw runtime_error("bad area");ax=u16(p,0);ay=u16(p,2);az=p[4];area=true;}
  else if(n.t==5||n.t==14){if(!area||p.size()<(n.t==14?6:2))throw runtime_error("bad tile");tiles.push_back(key(ax+p[0],ay+p[1],az));tile=true;if(n.t==14)houses[u32(p,2)]++;}
  else if(n.t==13){unsigned id=u32(p,0),len=u16(p,4);size_t i=6+len;if(p.size()!=i+5)throw runtime_error("bad town");towns.emplace_back(id,key(u16(p,i),u16(p,i+2),p[i+4]));}
  else if(n.t==6){if(!tile||p.size()<2)throw runtime_error("item outside tile");for(size_t i=2;i<p.size();){unsigned k=p[i++];switch(k){case 4:case 5:case 10:case 22:i+=2;break;case 8:if(i+5>p.size())throw runtime_error("short teleport");teleports.push_back(key(u16(p,i),u16(p,i+2),p[i+4]));i+=5;break;case 12:case 14:case 15:case 17:i++;break;case 16:case 18:case 20:case 21:i+=4;break;case 6:case 7:case 19:{unsigned len=u16(p,i);i+=2+len;break;}default:throw runtime_error("unsupported item attribute");}if(i>p.size())throw runtime_error("short attr");}}
  else if(n.t!=2&&n.t!=12)throw runtime_error("unknown node");
 };
 for(size_t i=4;i<d.size();i++){unsigned c=d[i];if(c==254){if(st.empty()){if(++roots!=1)throw runtime_error("extra root");}else flush();if(++i>=d.size()||st.size()>64)throw runtime_error("bad node");st.push_back({d[i],{}});}else if(c==255){if(st.empty())throw runtime_error("bad end");flush();unsigned t=st.back().t;st.pop_back();if(t==5||t==14)tile=false;if(t==4)area=false;}else{if(st.empty()||st.back().done)throw runtime_error("bad property");if(c==253){if(++i>=d.size())throw runtime_error("short escape");c=d[i];}st.back().p.push_back(c);}}
 if(!st.empty()||roots!=1)throw runtime_error("incomplete tree");
 sort(tiles.begin(),tiles.end());auto uniq=unique(tiles.begin(),tiles.end());auto duplicate=tiles.end()-uniq;tiles.erase(uniq,tiles.end());
 auto has=[&](uint64_t p){return binary_search(tiles.begin(),tiles.end(),p);};
 size_t missingTele=0,missingTown=0,zeroTele=0;for(auto p:teleports){if(!p)zeroTele++;else if(!has(p))missingTele++;}for(auto [id,p]:towns)if(!has(p))missingTown++;
 string prefix=argv[2];if(std::filesystem::exists(prefix+".tiles")||std::filesystem::exists(prefix+".tsv"))throw runtime_error("output exists");ofstream bin(prefix+".tiles",ios::binary);if(!bin)throw runtime_error("cannot open output");for(auto p:tiles)for(int i=0;i<8;i++)bin.put(char((p>>(8*i))&255));if(!bin)throw runtime_error("write failed");ofstream meta(prefix+".tsv");if(!meta)throw runtime_error("cannot open metadata");for(auto [id,n]:houses)meta<<"house\t"<<id<<'\t'<<n<<'\n';for(auto [id,p]:towns)meta<<"town\t"<<id<<'\t'<<p<<'\n';if(!meta)throw runtime_error("write failed");
 cout<<"unique_tiles "<<tiles.size()<<" duplicate_tiles "<<duplicate<<" map_house_ids "<<houses.size()<<" towns "<<towns.size()<<" town_destinations_missing "<<missingTown<<" teleport_destinations "<<teleports.size()<<" teleport_destinations_missing "<<missingTele<<" zero_teleport_destinations "<<zeroTele<<'\n';
 return 0;
 }catch(const exception&e){cerr<<e.what()<<'\n';return 1;}}
