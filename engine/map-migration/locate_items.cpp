// Read-only OTBM scanner: locate selected item IDs, including nested items.
#include <algorithm>
#include <array>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <map>
#include <set>
#include <stdexcept>
#include <string>
#include <tuple>
#include <vector>
using namespace std;
struct Node { unsigned t; vector<unsigned char> p; bool done=false; };
struct Pos { unsigned x=0,y=0,z=0; bool valid=false; };
int main(int argc,char**argv){try{
 if(argc<3)throw runtime_error("Usage: locate_items map.otbm item_id ...");
 set<unsigned> wanted;
 for(int i=2;i<argc;i++){string arg=argv[i];size_t end=0;unsigned long id=stoul(arg,&end);if(end!=arg.size()||id>65535)throw runtime_error("Invalid ID");wanted.insert(id);}
 ifstream f(argv[1],ios::binary|ios::ate);if(!f||f.tellg()<10||f.tellg()>500000000)throw runtime_error("Invalid file size");f.seekg(0);
 vector<unsigned char>d((istreambuf_iterator<char>(f)),{});
 if(!((d[0]=='O'&&d[1]=='T'&&d[2]=='B'&&d[3]=='M')||(d[0]==0&&d[1]==0&&d[2]==0&&d[3]==0)))throw runtime_error("Invalid signature");
 vector<Node> st;Pos area,tile;unsigned roots=0;uint64_t count=0;
 cout<<"item_id,x,y,z,location\n";
 auto record=[&](unsigned id,const char* location){if(!tile.valid)throw runtime_error("Item outside tile");if(wanted.count(id)){cout<<id<<','<<tile.x<<','<<tile.y<<','<<tile.z<<','<<location<<'\n';count++;}};
 auto flush=[&](Node& n){if(n.done)return;n.done=true;auto&p=n.p;auto u16=[&](size_t i){if(i+2>p.size())throw runtime_error("Short property");return unsigned(p[i]|(p[i+1]<<8));};
  if(n.t==4){if(p.size()!=5)throw runtime_error("Bad area");area={u16(0),u16(2),p[4],true};tile.valid=false;}
  else if(n.t==5||n.t==14){size_t i=n.t==14?6:2;if(!area.valid||p.size()<i)throw runtime_error("Bad tile");tile={area.x+p[0],area.y+p[1],area.z,true};if(tile.x>65535||tile.y>65535||tile.z>15)throw runtime_error("Invalid coordinates");while(i<p.size()){unsigned a=p[i++];if(a==3){if(i+4>p.size())throw runtime_error("Short flags");i+=4;}else if(a==9){record(u16(i),"inline");i+=2;}else throw runtime_error("Unknown tile attribute");}}
  else if(n.t==6)record(u16(0),"item-node");
 };
 for(size_t i=4;i<d.size();i++){unsigned c=d[i];if(c==254){if(!st.empty())flush(st.back());else if(++roots!=1)throw runtime_error("Multiple roots");if(++i>=d.size()||st.size()>64)throw runtime_error("Bad start");st.push_back({d[i],{}});}else if(c==255){if(st.empty())throw runtime_error("Bad end");flush(st.back());unsigned t=st.back().t;st.pop_back();if(t==5||t==14)tile.valid=false;if(t==4)area.valid=false;}else{if(st.empty()||st.back().done)throw runtime_error("Unexpected property");if(c==253){if(++i>=d.size())throw runtime_error("Short escape");c=d[i];}st.back().p.push_back(c);}}
 if(!st.empty()||roots!=1)throw runtime_error("Incomplete map");
 cerr<<"Located "<<count<<" references. Source unchanged.\n";
 return 0;
 }catch(const exception&e){cerr<<e.what()<<'\n';return 2;}}
