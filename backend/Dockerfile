FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY backend/pom.xml backend/pom.xml
COPY backend/src backend/src
COPY data-gen/output data-gen/output
RUN mvn -q -f backend/pom.xml -DskipTests package

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /src/backend/target/credbridge-backend-0.1.0.jar app.jar
EXPOSE 8080
CMD ["java", "-jar", "app.jar"]
