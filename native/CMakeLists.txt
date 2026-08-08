add_library(trycode_core STATIC
  src/diagnostic.cpp
  src/json.cpp
  src/project_document.cpp
  src/runtime_host.cpp
)

target_include_directories(trycode_core PUBLIC include)
target_compile_features(trycode_core PUBLIC cxx_std_20)
set_target_properties(trycode_core PROPERTIES CXX_EXTENSIONS OFF)

if(MSVC)
  target_compile_options(trycode_core PRIVATE /W4 /permissive-)
else()
  target_compile_options(trycode_core PRIVATE -Wall -Wextra -Wpedantic -Wconversion)
endif()

add_executable(trycode_native src/main.cpp)
target_link_libraries(trycode_native PRIVATE trycode_core)

if(BUILD_TESTING)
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

