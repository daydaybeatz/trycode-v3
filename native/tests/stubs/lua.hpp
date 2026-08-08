#pragma once

#include <cstddef>

extern "C" {
struct lua_State;
using lua_CFunction = int (*)(lua_State*);

lua_State* luaL_newstate();
void luaL_openlibs(lua_State*);
void lua_close(lua_State*);
int luaL_loadbuffer(lua_State*, const char*, std::size_t, const char*);
int lua_pcall(lua_State*, int, int, int);
const char* lua_tostring(lua_State*, int);
void* lua_touserdata(lua_State*, int);
void lua_pushnumber(lua_State*, double);
void lua_pushlightuserdata(lua_State*, void*);
void lua_pushcclosure(lua_State*, lua_CFunction, int);
void lua_setglobal(lua_State*, const char*);
void lua_getglobal(lua_State*, const char*);
int lua_isfunction(lua_State*, int);
void lua_settop(lua_State*, int);
}

#define lua_upvalueindex(index) (-(10002 + (index)))
#define lua_pop(state, count) lua_settop((state), -(count)-1)

