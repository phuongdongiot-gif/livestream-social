import { USER_PROFILE_FIELDS } from './fragments';

export const REGISTER_MUTATION = /* GraphQL */ `
  ${USER_PROFILE_FIELDS}
  mutation Register($input: RegisterGqlInput!) {
    register(input: $input) {
      accessToken
      user {
        ...UserProfileFields
      }
    }
  }
`;

export const LOGIN_MUTATION = /* GraphQL */ `
  ${USER_PROFILE_FIELDS}
  mutation Login($input: LoginGqlInput!) {
    login(input: $input) {
      accessToken
      user {
        ...UserProfileFields
      }
    }
  }
`;

export const ME_QUERY = /* GraphQL */ `
  ${USER_PROFILE_FIELDS}
  query Me {
    me {
      ...UserProfileFields
    }
  }
`;
