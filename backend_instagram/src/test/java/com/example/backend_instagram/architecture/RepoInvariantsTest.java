package com.example.backend_instagram.architecture;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.example.backend_instagram.config.SecurityConfiguration;
import com.example.backend_instagram.controller.AdminAuditController;
import com.example.backend_instagram.controller.UserController;
import com.example.backend_instagram.entity.AuditLog;
import com.example.backend_instagram.entity.User;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import java.lang.annotation.Annotation;
import java.lang.reflect.Field;
import java.lang.reflect.GenericArrayType;
import java.lang.reflect.Method;
import java.lang.reflect.ParameterizedType;
import java.lang.reflect.Type;
import java.lang.reflect.WildcardType;
import java.security.Principal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.config.BeanDefinition;
import org.springframework.context.annotation.ClassPathScanningCandidateComponentProvider;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;

class RepoInvariantsTest {

  private static final String CONTROLLER_PACKAGE = "com.example.backend_instagram.controller";

  private static final List<Class<? extends Annotation>> HANDLER_MAPPING_ANNOTATIONS = List.of(
    GetMapping.class,
    PostMapping.class,
    PutMapping.class,
    PatchMapping.class,
    DeleteMapping.class,
    RequestMapping.class
  );

  @Test
  void userControllerHasNoHardDeleteEndpoint() {
    for (Method method : UserController.class.getDeclaredMethods()) {
      assertFalse(
        method.isAnnotationPresent(DeleteMapping.class),
        () -> "UserController must not expose @DeleteMapping on " + method.getName()
      );
      RequestMapping rm = method.getAnnotation(RequestMapping.class);
      if (rm != null) {
        assertFalse(
          Arrays.asList(rm.method()).contains(RequestMethod.DELETE),
          () -> "UserController must not expose DELETE @RequestMapping on " + method.getName()
        );
      }
    }
  }

  @Test
  void userEntityHidesPasswordAndRefreshTokenFromJson() throws NoSuchFieldException {
    for (String fieldName : List.of("userPassword", "refreshToken")) {
      Field field = User.class.getDeclaredField(fieldName);
      boolean hasJsonIgnore = field.isAnnotationPresent(JsonIgnore.class);
      JsonProperty jsonProperty = field.getAnnotation(JsonProperty.class);
      boolean isWriteOnly =
        jsonProperty != null && jsonProperty.access() == JsonProperty.Access.WRITE_ONLY;
      assertTrue(
        hasJsonIgnore || isWriteOnly,
        () -> "User." + fieldName + " must have @JsonIgnore or @JsonProperty(access = WRITE_ONLY)"
      );
    }
  }

  @Test
  void auditLogHasNoForeignKeyRelationAndNoDeleteOrUpdateInController() {
    for (Field field : AuditLog.class.getDeclaredFields()) {
      assertFalse(
        field.isAnnotationPresent(ManyToOne.class) || field.isAnnotationPresent(OneToOne.class),
        () -> "AuditLog." + field.getName() + " must not use @ManyToOne/@OneToOne"
      );
    }

    for (Method method : AdminAuditController.class.getDeclaredMethods()) {
      assertFalse(
        method.isAnnotationPresent(PostMapping.class) ||
          method.isAnnotationPresent(PutMapping.class) ||
          method.isAnnotationPresent(PatchMapping.class) ||
          method.isAnnotationPresent(DeleteMapping.class),
        () -> "AdminAuditController must be read-only, found mutating mapping on " + method.getName()
      );
      RequestMapping rm = method.getAnnotation(RequestMapping.class);
      if (rm != null) {
        boolean onlyGet =
          rm.method().length > 0 &&
          Arrays.stream(rm.method()).allMatch(m -> m == RequestMethod.GET);
        assertTrue(
          onlyGet,
          () -> "AdminAuditController @RequestMapping on " + method.getName() + " must only allow GET"
        );
      }
    }
  }

  @Test
  void stompMessageMappingsRequirePrincipal() throws ClassNotFoundException {
    List<Class<?>> controllers = scanControllerClasses();
    int messageMappingCount = 0;

    for (Class<?> controller : controllers) {
      for (Method method : controller.getDeclaredMethods()) {
        if (method.isAnnotationPresent(MessageMapping.class)) {
          messageMappingCount++;
          boolean hasPrincipal = Arrays
            .stream(method.getParameterTypes())
            .anyMatch(Principal.class::isAssignableFrom);
          assertTrue(
            hasPrincipal,
            () ->
              controller.getSimpleName() +
              "." +
              method.getName() +
              " (@MessageMapping) must declare a java.security.Principal parameter"
          );
        }
      }
    }

    assertTrue(messageMappingCount > 0, "Expected at least one @MessageMapping method");
  }

  @Test
  void adminControllersReturnDtosAndAreGuarded() throws ClassNotFoundException {
    assertNotNull(SecurityConfiguration.class);

    List<Class<?>> adminControllers = scanControllerClasses()
      .stream()
      .filter(c -> c.getSimpleName().startsWith("Admin") && c.getSimpleName().endsWith("Controller"))
      .toList();

    assertFalse(adminControllers.isEmpty(), "Expected at least one Admin*Controller");

    for (Class<?> controller : adminControllers) {
      RequestMapping classMapping = controller.getAnnotation(RequestMapping.class);
      assertNotNull(
        classMapping,
        () -> controller.getSimpleName() + " must declare class-level @RequestMapping"
      );

      String[] paths = classMapping.value().length > 0 ? classMapping.value() : classMapping.path();
      assertTrue(
        paths.length > 0 &&
          Arrays.stream(paths).allMatch(p -> p.startsWith("/api/v1/admin")),
        () -> controller.getSimpleName() + " @RequestMapping must start with /api/v1/admin"
      );

      boolean classHasPreAuthorize = controller.isAnnotationPresent(PreAuthorize.class);

      for (Method method : controller.getDeclaredMethods()) {
        boolean isHandler = HANDLER_MAPPING_ANNOTATIONS
          .stream()
          .anyMatch(method::isAnnotationPresent);
        if (!isHandler) {
          continue;
        }

        assertFalse(
          containsType(method.getGenericReturnType(), User.class),
          () ->
            controller.getSimpleName() +
            "." +
            method.getName() +
            " must return DTOs, not User entity"
        );

        boolean methodHasPreAuthorize = method.isAnnotationPresent(PreAuthorize.class);
        assertTrue(
          classHasPreAuthorize || methodHasPreAuthorize,
          () ->
            controller.getSimpleName() +
            "." +
            method.getName() +
            " must be guarded by @PreAuthorize"
        );
      }
    }
  }

  private static List<Class<?>> scanControllerClasses() throws ClassNotFoundException {
    ClassPathScanningCandidateComponentProvider scanner =
      new ClassPathScanningCandidateComponentProvider(false);
    scanner.addIncludeFilter((metadataReader, metadataReaderFactory) -> true);
    Set<BeanDefinition> candidates = scanner.findCandidateComponents(CONTROLLER_PACKAGE);
    List<Class<?>> classes = new ArrayList<>();
    for (BeanDefinition bd : candidates) {
      String className = bd.getBeanClassName();
      if (className != null && !className.contains("$")) {
        classes.add(Class.forName(className));
      }
    }
    return classes;
  }

  private static boolean containsType(Type type, Class<?> target) {
    if (type == null) {
      return false;
    }
    if (type instanceof Class<?> clazz) {
      return target.equals(clazz);
    }
    if (type instanceof ParameterizedType pt) {
      if (containsType(pt.getRawType(), target)) {
        return true;
      }
      for (Type arg : pt.getActualTypeArguments()) {
        if (containsType(arg, target)) {
          return true;
        }
      }
      return false;
    }
    if (type instanceof WildcardType wt) {
      for (Type upper : wt.getUpperBounds()) {
        if (containsType(upper, target)) {
          return true;
        }
      }
      for (Type lower : wt.getLowerBounds()) {
        if (containsType(lower, target)) {
          return true;
        }
      }
      return false;
    }
    if (type instanceof GenericArrayType gat) {
      return containsType(gat.getGenericComponentType(), target);
    }
    return false;
  }
}
