add_library(trycode_core STATIC
  src/diagnostic.cpp
  src/json.cpp
  src/project_document.cpp
  src/runtime_host.cpp
  src/script_runtime.cpp
)

target_include_directories(trycode_core PUBLIC include)
target_compile_features(trycode_core PUBLIC cxx_std_20)
set_target_properties(trycode_core PROPERTIES CXX_EXTENSIONS OFF)

set(TRYCODE_LUAJIT_ROOT "" CACHE PATH "LuaJIT 2.1 installation prefix")
option(TRYCODE_REQUIRE_LUAJIT "Fail configuration when LuaJIT 2.1 is unavailable" OFF)
find_path(TRYCODE_LUAJIT_INCLUDE_DIR lua.hpp
  HINTS "${TRYCODE_LUAJIT_ROOT}/include"
  PATH_SUFFIXES luajit-2.1
)
find_library(TRYCODE_LUAJIT_LIBRARY
  NAMES luajit-5.1 luajit
  HINTS "${TRYCODE_LUAJIT_ROOT}/lib" "${TRYCODE_LUAJIT_ROOT}/lib64"
)
if(TRYCODE_LUAJIT_INCLUDE_DIR AND TRYCODE_LUAJIT_LIBRARY)
  file(STRINGS "${TRYCODE_LUAJIT_INCLUDE_DIR}/luajit.h" TRYCODE_LUAJIT_VERSION_LINE
    REGEX "^#define LUAJIT_VERSION_NUM[ 	]+[0-9]+"
  )
  string(REGEX MATCH "[0-9]+" TRYCODE_LUAJIT_VERSION_NUM "${TRYCODE_LUAJIT_VERSION_LINE}")
  if(TRYCODE_LUAJIT_VERSION_NUM LESS 20100)
    message(FATAL_ERROR "TRY-CODE requires LuaJIT 2.1 or newer")
  endif()
  target_compile_definitions(trycode_core PUBLIC TRYCODE_HAS_LUAJIT=1)
  target_include_directories(trycode_core PRIVATE "${TRYCODE_LUAJIT_INCLUDE_DIR}")
  target_link_libraries(trycode_core PRIVATE "${TRYCODE_LUAJIT_LIBRARY}")
  message(STATUS "LuaJIT enabled: ${TRYCODE_LUAJIT_LIBRARY}")
elseif(TRYCODE_REQUIRE_LUAJIT)
  message(FATAL_ERROR "LuaJIT 2.1 not found; set TRYCODE_LUAJIT_ROOT")
else()
  target_compile_definitions(trycode_core PUBLIC TRYCODE_HAS_LUAJIT=0)
  message(WARNING "LuaJIT 2.1 not found; native scripting is disabled")
endif()

if(MSVC)
  target_compile_options(trycode_core PRIVATE /W4 /permissive-)
else()
  target_compile_options(trycode_core PRIVATE -Wall -Wextra -Wpedantic -Wconversion)
endif()

add_executable(trycode_native src/main.cpp)
target_link_libraries(trycode_native PRIVATE trycode_core)

if(BUILD_TESTING)
  # Compile the enabled bridge even when the environment has no LuaJIT package.
  # The declaration-only stub never ships or links; real behavior tests run when
  # TRYCODE_HAS_LUAJIT is enabled by dependency discovery.
  add_library(trycode_luajit_bridge_compile_test OBJECT src/script_runtime.cpp)
  target_compile_features(trycode_luajit_bridge_compile_test PRIVATE cxx_std_20)
  target_compile_definitions(trycode_luajit_bridge_compile_test PRIVATE TRYCODE_HAS_LUAJIT=1)
  target_include_directories(trycode_luajit_bridge_compile_test PRIVATE
    tests/stubs
    include
  )
  add_executable(trycode_native_tests tests/runtime_host_test.cpp)
  target_link_libraries(trycode_native_tests PRIVATE trycode_core)
  target_compile_definitions(trycode_native_tests PRIVATE
    TRYCODE_DEFAULT_FIXTURE="${PROJECT_SOURCE_DIR}/tests/fixtures/default-project.json"
    TRYCODE_LEGACY_FIXTURE="${PROJECT_SOURCE_DIR}/tests/fixtures/legacy-project.json"
  )
  add_test(NAME native_unit COMMAND trycode_native_tests)
  add_test(NAME native_protocol_info COMMAND trycode_native --info)
  set_tests_properties(native_protocol_info PROPERTIES
    PASS_REGULAR_EXPRESSION "\"protocolVersion\":1"
  )
  add_test(NAME native_validate_fixture
    COMMAND trycode_native --validate "${PROJECT_SOURCE_DIR}/tests/fixtures/default-project.json"
  )
  set_tests_properties(native_validate_fixture PROPERTIES
    PASS_REGULAR_EXPRESSION "\"valid\":true"
  )
endif()
